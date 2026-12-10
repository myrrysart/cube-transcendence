ALTER TABLE "User" ADD COLUMN "bio" TEXT NOT NULL DEFAULT '',
ADD COLUMN "avatar" BYTEA,
ADD COLUMN "avatarUpdatedAt" TIMESTAMPTZ(3);
ALTER TABLE "User" ADD CONSTRAINT "User_avatar_pair" CHECK (("avatar" IS NULL) = ("avatarUpdatedAt" IS NULL));
ALTER TABLE "Session" ADD COLUMN "lastSeenAt" TIMESTAMPTZ(3);
CREATE TABLE "Friend" (
  "userId" UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "friendId" UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Friend_pkey" PRIMARY KEY ("userId", "friendId"),
  CONSTRAINT "Friend_not_self" CHECK ("userId" <> "friendId")
);
CREATE INDEX "Friend_friendId_idx" ON "Friend"("friendId");
