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
