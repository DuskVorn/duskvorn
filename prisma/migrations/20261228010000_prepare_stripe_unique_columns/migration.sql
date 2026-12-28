-- Pre-create nullable Stripe idempotency columns and their unique indexes.
-- Prisma db push otherwise treats these new unique constraints as a possible
-- data-loss operation and aborts Railway's pre-deploy command. The columns are
-- nullable and contain no legacy Stripe values; existing rows remain untouched.
-- This migration is idempotent and never uses --accept-data-loss.

DO $$
BEGIN
  IF to_regclass('"Subscription"') IS NOT NULL THEN
    ALTER TABLE "Subscription"
      ADD COLUMN IF NOT EXISTS "stripeSubscriptionId" TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS "Subscription_stripeSubscriptionId_key"
      ON "Subscription" ("stripeSubscriptionId");
  END IF;

  IF to_regclass('"SubscriptionPayment"') IS NOT NULL THEN
    ALTER TABLE "SubscriptionPayment"
      ADD COLUMN IF NOT EXISTS "stripeCheckoutSessionId" TEXT;
    ALTER TABLE "SubscriptionPayment"
      ADD COLUMN IF NOT EXISTS "stripeInvoiceId" TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS "SubscriptionPayment_stripeCheckoutSessionId_key"
      ON "SubscriptionPayment" ("stripeCheckoutSessionId");
    CREATE UNIQUE INDEX IF NOT EXISTS "SubscriptionPayment_stripeInvoiceId_key"
      ON "SubscriptionPayment" ("stripeInvoiceId");
  END IF;
END $$;
