# Database schema bootstrap

DuskVorn is being rebuilt on a new, empty PostgreSQL database before public launch.

The former migration chain was not a valid bootstrap for an empty database: its first migration referenced the legacy User table before creating it. The old migration SQL has therefore been removed from the clean-slate codebase.

The source of truth for the current database structure is `prisma/schema.prisma`. Railway runs `npx prisma db push --skip-generate` as a pre-deploy step. This command intentionally does not use `--accept-data-loss`: if a future schema change would drop or rewrite existing data, the deployment must stop for a reviewed migration instead of silently destroying data.

Do not restore the former migration folders. When the product needs versioned production migrations, create a fresh initial baseline from the current Prisma schema and replace this bootstrap process with `prisma migrate deploy`.
