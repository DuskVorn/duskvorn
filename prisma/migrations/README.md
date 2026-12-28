# Database schema deployment

The active deployment model uses Prisma's schema as the source of truth and Railway's `deploy.preDeployCommand` as the schema gate. Railway executes the reviewed, idempotent HELP and News retirement SQL, then runs the Stripe nullable-unique-column preflight, and finally runs Prisma `db push`.

The HELP and News retirement scripts are scoped to their retired feature data and schema objects. They do not reset or replace the database or delete unrelated DuskVorn data.

`20261228010000_prepare_stripe_unique_columns/migration.sql` adds the three nullable Stripe identifier columns to existing subscription tables when those tables exist, and creates their unique indexes before Prisma schema synchronization. This avoids Prisma treating the new nullable unique constraints as an unreviewed possible data-loss operation. Existing records are retained; no Stripe IDs are backfilled or fabricated.

The preflight is idempotent and deliberately does not use `--accept-data-loss`. The following Prisma `db push` remains the schema gate for the rest of the current schema.

Do not use `prisma migrate reset` or `--accept-data-loss` against production. Any future destructive schema change must use a reviewed, idempotent SQL script and an explicit Railway pre-deploy gate.
