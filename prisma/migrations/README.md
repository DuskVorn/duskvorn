# Database schema deployment

The active deployment model uses Prisma's schema as the source of truth and Railway's `deploy.preDeployCommand` as the schema gate. Railway runs the reviewed, idempotent HELP-removal SQL first, then runs `npx prisma db push` to synchronize the remaining schema.

`20261220150000_remove_help_feature/migration.sql` is a one-time logical deletion script that is safe to re-run. It removes only HELP campaign tables, HELP-only report/notification/payment-ledger rows, and the retired report relation. It does not reset or replace the database and does not delete unrelated users, posts, messages, support tickets, creator payments, or other DuskVorn data.

The SQL is executed before `db push` because Prisma intentionally does not use `--accept-data-loss`. The reviewed script explicitly removes the retired feature's data first; the subsequent schema sync can then complete without asking Prisma to infer whether a destructive change is safe.

Do not use `prisma migrate reset` against production. Any future destructive schema change must use a reviewed, idempotent SQL script and an explicit Railway pre-deploy gate.
