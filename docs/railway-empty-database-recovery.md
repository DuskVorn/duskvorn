# One-time Railway production database recovery

## Why this runbook exists

The Railway production database was inspected on 2026-12-14. Its `public`
schema contained exactly two tables: `MusicArtist` and
`_prisma_migrations`. `MusicArtist` contained zero rows. The migration
history contained exactly one unfinished migration:
`20260902190000_duskvorn_music`. That migration fails because it references
`User`, which does not exist.

This runbook is deliberately limited to that exact empty-database state.
It is not a general production migration or reset procedure.

## Before running

1. Export a database backup if any production data must be retained.
2. Open the **duskvorn-core application service** console in Railway, not
   the Postgres service console. The application service has Prisma and
   the checked-in schema.
3. Confirm its `DATABASE_URL` points to the same Postgres service shown in
   the Railway project.
4. Run the guarded script below. It re-checks the exact database state and
   exits without changing anything if it finds another table, a non-empty
   `MusicArtist`, or a different migration history.

## Run the recovery

From the application service shell:

```sh
DUSKVORN_CONFIRM_EMPTY_DB_RECOVERY=YES node scripts/recover-empty-production-db.js
```

The script then:

1. Verifies that the public schema contains only `MusicArtist` and
   `_prisma_migrations`.
2. Verifies `MusicArtist` has zero rows and the only migration record is
   the unfinished `20260902190000_duskvorn_music` entry.
3. Runs `prisma db push` against the checked-in current schema. The
   destructive-change acknowledgement is confined to this guarded case,
   where the only application table has been proven empty.
4. Marks each existing migration folder as applied, because the resulting
   database has been synchronized directly to the current Prisma schema.
5. Runs `prisma migrate status` as the final verification.

It never runs `migrate reset`, never deletes the database, and never
rewrites historical migration SQL.

## After the script succeeds

1. Restart the `duskvorn-core` Railway service.
2. Confirm the pre-deploy `npx prisma migrate deploy` finishes successfully
   and reports no pending migrations.
3. Confirm the application deployment becomes healthy and the public
   health endpoint responds.
4. Keep `railway.json`'s pre-deploy migration gate. The app start command
   is intentionally only `NODE_ENV=production node server.js`, so multiple
   replicas do not each try to run migrations during boot.

## Important limitation

This one-time recovery makes the verified Railway production database
match the current schema and records the existing migration history as
applied. It does not manufacture a historical baseline migration for a
brand-new empty database. A separate clean-install migration baseline
must be designed and tested against a disposable PostgreSQL instance
before claiming that a fresh database can be built using
`prisma migrate deploy` alone.
