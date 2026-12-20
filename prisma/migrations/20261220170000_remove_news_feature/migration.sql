-- Retire DuskVorn News completely. This migration is intentionally scoped
-- to News-owned data and schema objects; unrelated platform data is preserved.
DROP TABLE IF EXISTS
  "NewsPublication",
  "NewsRendition",
  "NewsStorySource",
  "NewsStory",
  "NewsSource",
  "NewsFeed",
  "NewsJobRun",
  "NewsAutomationSetting",
  "NewsArticle",
  "JournalistProfile"
CASCADE;

ALTER TABLE "User" DROP COLUMN IF EXISTS "isEditorialFeed";

-- Journalist accounts become ordinary user accounts as the editorial program retires.
UPDATE "User" SET "role" = 'USER' WHERE "role"::text = 'JOURNALIST';
ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
CREATE TYPE "Role_new" AS ENUM ('USER', 'MODERATOR', 'ADMIN');
ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role_new" USING "role"::text::"Role_new";
DROP TYPE "Role";
ALTER TYPE "Role_new" RENAME TO "Role";
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'USER'::"Role";

DROP TYPE IF EXISTS
  "NewsArticleStatus",
  "NewsArticleCategory",
  "NewsRegion",
  "NewsTopic",
  "NewsSourceStatus",
  "NewsStoryStatus",
  "NewsConfidence",
  "NewsRenditionStatus",
  "NewsPublicationStatus",
  "NewsJobStatus",
  "JournalistStatus"
CASCADE;
