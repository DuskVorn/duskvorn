import { defineConfig } from "vitest/config";
import path from "path";

// Prisma 7 no longer auto-loads .env for local test runs.
// CI provides its database and Redis URLs as environment variables.
import "dotenv/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Integration suites share a live Postgres instance; run test files
    // sequentially to avoid concurrent seeding and teardown conflicts.
    fileParallelism: false,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
