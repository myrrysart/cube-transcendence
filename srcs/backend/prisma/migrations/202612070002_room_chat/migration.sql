CREATE TABLE "RoomMessage" (
  "id" UUID NOT NULL PRIMARY KEY,
  "roomId" UUID NOT NULL REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "authorId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "text" VARCHAR(500) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RoomMessage_nonempty" CHECK (char_length(btrim("text")) > 0)
);
CREATE INDEX "RoomMessage_roomId_createdAt_id_idx" ON "RoomMessage"("roomId", "createdAt", "id");
CREATE INDEX "RoomMessage_roomId_authorId_createdAt_idx" ON "RoomMessage"("roomId", "authorId", "createdAt");
