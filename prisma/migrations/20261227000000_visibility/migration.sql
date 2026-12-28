-- Existing items stay visible to everyone, so nobody loses access. The anchor
-- (whose family the levels are measured from) starts as the uploader, the
-- album's creator, or the person a page is about.
ALTER TABLE "Media" ADD COLUMN "visibility" TEXT NOT NULL DEFAULT 'EVERYONE';
ALTER TABLE "Media" ADD COLUMN "anchorPersonId" TEXT REFERENCES "Person" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Page" ADD COLUMN "visibility" TEXT NOT NULL DEFAULT 'EVERYONE';
ALTER TABLE "Page" ADD COLUMN "anchorPersonId" TEXT REFERENCES "Person" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Album" ADD COLUMN "visibility" TEXT NOT NULL DEFAULT 'EVERYONE';
ALTER TABLE "Album" ADD COLUMN "anchorPersonId" TEXT REFERENCES "Person" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

UPDATE "Media" SET "anchorPersonId" = (SELECT "id" FROM "Person" WHERE "userId" = "Media"."uploaderId");
UPDATE "Album" SET "anchorPersonId" = (SELECT "id" FROM "Person" WHERE "userId" = "Album"."creatorId");
UPDATE "Page" SET "anchorPersonId" = COALESCE(
  (SELECT "id" FROM "Person" WHERE "pageId" = "Page"."id"),
  (SELECT "id" FROM "Person" WHERE "userId" = "Page"."authorId")
);

-- CreateTable
CREATE TABLE "AccessChange" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "allowed" BOOLEAN NOT NULL,
    "personId" TEXT NOT NULL,
    "mediaId" TEXT,
    "pageId" TEXT,
    "albumId" TEXT,
    CONSTRAINT "AccessChange_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AccessChange_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AccessChange_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "Page" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AccessChange_albumId_fkey" FOREIGN KEY ("albumId") REFERENCES "Album" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "AccessChange_mediaId_personId_key" ON "AccessChange"("mediaId", "personId");
CREATE UNIQUE INDEX "AccessChange_pageId_personId_key" ON "AccessChange"("pageId", "personId");
CREATE UNIQUE INDEX "AccessChange_albumId_personId_key" ON "AccessChange"("albumId", "personId");
CREATE INDEX "AccessChange_personId_idx" ON "AccessChange"("personId");
