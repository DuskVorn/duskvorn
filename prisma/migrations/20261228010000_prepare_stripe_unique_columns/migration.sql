-- Ensure Prisma sees the nullable Stripe identifiers as real UNIQUE
-- constraints before db push. This script is safe to re-run on every deploy.
-- It never deletes rows, drops columns, or uses --accept-data-loss.

DO $$
BEGIN
  IF to_regclass('public."Subscription"') IS NOT NULL THEN
    ALTER TABLE public."Subscription"
      ADD COLUMN IF NOT EXISTS "stripeSubscriptionId" TEXT;

    IF EXISTS (
      SELECT 1 FROM public."Subscription"
      WHERE "stripeSubscriptionId" IS NOT NULL
      GROUP BY "stripeSubscriptionId" HAVING COUNT(*) > 1
    ) THEN
      RAISE EXCEPTION 'Duplicate non-null Subscription.stripeSubscriptionId values; refusing to add unique constraint';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conrelid = 'public."Subscription"'::regclass
        AND conname = 'Subscription_stripeSubscriptionId_key'
    ) THEN
      IF to_regclass('public."Subscription_stripeSubscriptionId_key"') IS NOT NULL THEN
        ALTER TABLE public."Subscription"
          ADD CONSTRAINT "Subscription_stripeSubscriptionId_key"
          UNIQUE USING INDEX "Subscription_stripeSubscriptionId_key";
      ELSE
        ALTER TABLE public."Subscription"
          ADD CONSTRAINT "Subscription_stripeSubscriptionId_key"
          UNIQUE ("stripeSubscriptionId");
      END IF;
    END IF;
  END IF;

  IF to_regclass('public."SubscriptionPayment"') IS NOT NULL THEN
    ALTER TABLE public."SubscriptionPayment"
      ADD COLUMN IF NOT EXISTS "stripeCheckoutSessionId" TEXT;
    ALTER TABLE public."SubscriptionPayment"
      ADD COLUMN IF NOT EXISTS "stripeInvoiceId" TEXT;

    IF EXISTS (
      SELECT 1 FROM public."SubscriptionPayment"
      WHERE "stripeCheckoutSessionId" IS NOT NULL
      GROUP BY "stripeCheckoutSessionId" HAVING COUNT(*) > 1
    ) THEN
      RAISE EXCEPTION 'Duplicate non-null SubscriptionPayment.stripeCheckoutSessionId values; refusing to add unique constraint';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public."SubscriptionPayment"
      WHERE "stripeInvoiceId" IS NOT NULL
      GROUP BY "stripeInvoiceId" HAVING COUNT(*) > 1
    ) THEN
      RAISE EXCEPTION 'Duplicate non-null SubscriptionPayment.stripeInvoiceId values; refusing to add unique constraint';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conrelid = 'public."SubscriptionPayment"'::regclass
        AND conname = 'SubscriptionPayment_stripeCheckoutSessionId_key'
    ) THEN
      IF to_regclass('public."SubscriptionPayment_stripeCheckoutSessionId_key"') IS NOT NULL THEN
        ALTER TABLE public."SubscriptionPayment"
          ADD CONSTRAINT "SubscriptionPayment_stripeCheckoutSessionId_key"
          UNIQUE USING INDEX "SubscriptionPayment_stripeCheckoutSessionId_key";
      ELSE
        ALTER TABLE public."SubscriptionPayment"
          ADD CONSTRAINT "SubscriptionPayment_stripeCheckoutSessionId_key"
          UNIQUE ("stripeCheckoutSessionId");
      END IF;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conrelid = 'public."SubscriptionPayment"'::regclass
        AND conname = 'SubscriptionPayment_stripeInvoiceId_key'
    ) THEN
      IF to_regclass('public."SubscriptionPayment_stripeInvoiceId_key"') IS NOT NULL THEN
        ALTER TABLE public."SubscriptionPayment"
          ADD CONSTRAINT "SubscriptionPayment_stripeInvoiceId_key"
          UNIQUE USING INDEX "SubscriptionPayment_stripeInvoiceId_key";
      ELSE
        ALTER TABLE public."SubscriptionPayment"
          ADD CONSTRAINT "SubscriptionPayment_stripeInvoiceId_key"
          UNIQUE ("stripeInvoiceId");
      END IF;
    END IF;
  END IF;
END $$;
