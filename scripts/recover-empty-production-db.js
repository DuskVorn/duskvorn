#!/usr/bin/env node
"use strict";

/**
 * One-time, fail-closed recovery for the specifically verified empty Railway
 * production database that contains only MusicArtist and _prisma_migrations,
 * with one failed zrp_music migration.
 *
 * This is NOT a general-purpose database reset. It refuses to run if the
 * live database differs from the exact state verified on 2026-12-14.
 *
 * Run from the duskvorn-core service shell after npm install:
 *   DUSKVORN_CONFIRM_EMPTY_DB_RECOVERY=YES node scripts/recover-empty-production-db.js
 *
 * The operator must first export a backup or confirm that the database has no
 * production data that needs retaining.
 */

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { Client } = require("pg");

const EXPECTED_MIGRATION = "20260902190000_zrp_music";
const EXPECTED_TABLES = ["MusicArtist", "_prisma_migrations"];

function stop(message) {
  console.error("\nRECOVERY ABORTED: " + message);
  process.exitCode = 1;
}

async function main() {
  if (process.env.DUSKVORN_CONFIRM_EMPTY_DB_RECOVERY !== "YES") {
    return stop(
      "Set DUSKVORN_CONFIRM_EMPTY_DB_RECOVERY=YES only after exporting a backup or confirming this database contains no production data."
    );
  }

  if (!process.env.DATABASE_URL) {
    return stop("DATABASE_URL is not set.");
  }

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();

    const tableResult = await client.query(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
    );
    const actualTables = tableResult.rows.map((row) => row.tablename);
    if (
      actualTables.length !== EXPECTED_TABLES.length ||
      EXPECTED_TABLES.some((name) => !actualTables.includes(name))
    ) {
      return stop(
        "Unexpected public tables. Expected exactly [" +
          EXPECTED_TABLES.join(", ") +
          "], found [" +
          actualTables.join(", ") +
          "]. No schema changes were made."
      );
    }

    const artistCount = await client.query('SELECT COUNT(*)::bigint AS count FROM "MusicArtist"');
    if (artistCount.rows[0].count !== "0") {
      return stop(
        'MusicArtist is not empty (' +
          artistCount.rows[0].count +
          " rows). Preserve and investigate the data before any recovery."
      );
    }

    const migrationRows = await client.query(
      'SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY started_at'
    );
    if (
      migrationRows.rows.length !== 1 ||
      migrationRows.rows[0].migration_name !== EXPECTED_MIGRATION ||
      migrationRows.rows[0].finished_at !== null ||
      migrationRows.rows[0].rolled_back_at !== null
    ) {
      return stop(
        "Migration history differs from the verified failed-first-migration state. No schema changes were made."
      );
    }
  } finally {
    await client.end().catch(() => {});
  }

  const migrationsDir = path.join(process.cwd(), "prisma", "migrations");
  const migrations = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  if (!migrations.includes(EXPECTED_MIGRATION) || migrations.length < 2) {
    return stop("The local migration directory is incomplete.");
  }

  console.log(
    "\nVerified exact empty-database state. Synchronizing the database to the checked-in Prisma schema..."
  );

  // --accept-data-loss is deliberately limited to this guarded recovery:
  // the only application table was verified to contain zero rows and no
  // other public tables exist. No --force-reset or migrate reset is used.
  execFileSync("npx", ["prisma", "db", "push", "--accept-data-loss"], {
    stdio: "inherit",
    env: process.env,
  });

  console.log("\nRecording the existing migration history as represented by the synchronized schema...");
  for (const migration of migrations) {
    console.log("Marking applied: " + migration);
    execFileSync("npx", ["prisma", "migrate", "resolve", "--applied", migration], {
      stdio: "inherit",
      env: process.env,
    });
  }

  console.log("\nFinal migration status:");
  execFileSync("npx", ["prisma", "migrate", "status"], {
    stdio: "inherit",
    env: process.env,
  });

  console.log(
    "\nRecovery completed. Restart the Railway service. The Railway pre-deploy command remains the single migration gate."
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
