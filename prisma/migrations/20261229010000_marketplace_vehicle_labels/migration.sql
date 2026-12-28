-- Add seller-entered vehicle labels while retaining normalized catalog relations.
ALTER TABLE "AutomotiveListingDetails"
  ADD COLUMN IF NOT EXISTS "makeName" TEXT,
  ADD COLUMN IF NOT EXISTS "modelName" TEXT,
  ADD COLUMN IF NOT EXISTS "variantName" TEXT;
