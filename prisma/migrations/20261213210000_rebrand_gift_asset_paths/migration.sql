-- Rename legacy gift asset URLs to the DuskVorn asset namespace.
-- Keep this as a new additive migration; never rewrite previously applied migrations.

UPDATE "GiftDefinition"
SET
  "iconUrl" = REPLACE(REPLACE("iconUrl", '/gifts/zrp_', '/gifts/duskvorn_'), '/zrp_lightning', '/duskvorn_lightning'),
  "animationUrl" = REPLACE(REPLACE("animationUrl", '/gifts/zrp_', '/gifts/duskvorn_'), '/zrp_lightning', '/duskvorn_lightning'),
  "soundUrl" = REPLACE(REPLACE("soundUrl", '/gifts/zrp_', '/gifts/duskvorn_'), '/zrp_lightning', '/duskvorn_lightning')
WHERE
  "iconUrl" LIKE '%/gifts/zrp_%' OR "iconUrl" LIKE '%/zrp_lightning%'
  OR "animationUrl" LIKE '%/gifts/zrp_%' OR "animationUrl" LIKE '%/zrp_lightning%'
  OR "soundUrl" LIKE '%/gifts/zrp_%' OR "soundUrl" LIKE '%/zrp_lightning%';
