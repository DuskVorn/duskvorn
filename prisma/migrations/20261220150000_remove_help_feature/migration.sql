-- Remove the legacy humanitarian HELP campaign subsystem and its data.
-- Safe to run repeatedly and before db push on an empty database.
-- This is scoped to HELP-owned rows/tables only; all other platform data
-- (users, posts, messages, support tickets, creator payments, etc.) remains.

DO $$
BEGIN
  IF to_regclass('"Report"') IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND table_name = 'Report'
        AND column_name = 'campaignId'
    ) THEN
      EXECUTE 'DELETE FROM "Report" WHERE "campaignId" IS NOT NULL';
    END IF;
    EXECUTE 'ALTER TABLE "Report" DROP CONSTRAINT IF EXISTS "Report_campaignId_fkey"';
    EXECUTE 'DROP INDEX IF EXISTS "Report_campaignId_idx"';
    EXECUTE 'ALTER TABLE "Report" DROP COLUMN IF EXISTS "campaignId"';
  END IF;

  IF to_regclass('"Notification"') IS NOT NULL THEN
    EXECUTE $delete$
      DELETE FROM "Notification"
      WHERE "type" IN (
        'help_campaign_approved',
        'help_campaign_rejected',
        'help_campaign_removed',
        'help_new_offer'
      )
    $delete$;
  END IF;

  IF to_regclass('"ConsumedPaymentTransaction"') IS NOT NULL THEN
    EXECUTE 'DELETE FROM "ConsumedPaymentTransaction" WHERE "paymentType" = ''help_contribution''';
  END IF;
END $$;

DROP TABLE IF EXISTS "HelpWithdrawalRequest" CASCADE;
DROP TABLE IF EXISTS "HelpOffer" CASCADE;
DROP TABLE IF EXISTS "HelpContribution" CASCADE;
DROP TABLE IF EXISTS "HelpCampaign" CASCADE;

DROP TYPE IF EXISTS "HelpOfferStatus";
DROP TYPE IF EXISTS "HelpCampaignStatus";
DROP TYPE IF EXISTS "HelpNeedType";
DROP TYPE IF EXISTS "HelpCategory";
