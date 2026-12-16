CREATE TYPE "RoundCloseRule" AS ENUM ('last_submission', 'first_submission');

ALTER TABLE "Room"
  ADD COLUMN "roundDurationSeconds" INTEGER DEFAULT 15,
  ADD COLUMN "roundCloseRule" "RoundCloseRule" NOT NULL DEFAULT 'last_submission';

ALTER TABLE "Room"
  ADD CONSTRAINT "Room_round_duration_check"
  CHECK ("roundDurationSeconds" IS NULL OR "roundDurationSeconds" IN (15, 30, 60));

ALTER TABLE "Round"
  ALTER COLUMN "endsAt" DROP NOT NULL,
  ADD COLUMN "closedAt" TIMESTAMPTZ(3),
  ADD COLUMN "closeRule" "RoundCloseRule" NOT NULL DEFAULT 'last_submission';

ALTER TABLE "Round" DROP CONSTRAINT IF EXISTS "Round_time_window_check";
ALTER TABLE "Round"
  ADD CONSTRAINT "Round_time_window_check"
  CHECK ("endsAt" IS NULL OR "endsAt" > "startsAt");
