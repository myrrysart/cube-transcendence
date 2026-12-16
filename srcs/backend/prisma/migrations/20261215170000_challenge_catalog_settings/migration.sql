ALTER TABLE "Challenge"
  ADD COLUMN "collectionId" TEXT,
  ADD COLUMN "style" TEXT,
  ADD COLUMN "projection" TEXT;

CREATE INDEX "Challenge_style_projection_idx"
  ON "Challenge"("style", "projection");

ALTER TABLE "Room"
  ADD COLUMN "challengeStyle" TEXT NOT NULL DEFAULT 'single-cube-opaque-none',
  ADD COLUMN "challengeProjection" TEXT NOT NULL DEFAULT 'perspective';
