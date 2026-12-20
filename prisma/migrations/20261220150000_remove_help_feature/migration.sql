-- Permanently remove the legacy humanitarian HELP campaign subsystem.
-- This migration is intentionally scoped to HELP-owned data only; users,
-- posts, messages, support tickets, creator payments and other platform data
-- remain untouched.

ALTER TABLE IF EXISTS "Report" DROP CONSTRAINT IF EXISTS "Report_campaignId_fkey";
DROP INDEX IF EXISTS "Report_campaignId_idx";
ALTER TABLE IF EXISTS "Report" DROP COLUMN IF EXISTS "campaignId";

DROP TABLE IF EXISTS "HelpWithdrawalRequest" CASCADE;
DROP TABLE IF EXISTS "HelpOffer" CASCADE;
DROP TABLE IF EXISTS "HelpContribution" CASCADE;
DROP TABLE IF EXISTS "HelpCampaign" CASCADE;

DROP TYPE IF EXISTS "HelpOfferStatus";
DROP TYPE IF EXISTS "HelpCampaignStatus";
DROP TYPE IF EXISTS "HelpNeedType";
DROP TYPE IF EXISTS "HelpCategory";
