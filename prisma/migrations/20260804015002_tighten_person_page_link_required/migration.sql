/*
  Warnings:

  - Made the column `pageId` on table `Person` required. This step will fail if there are existing NULL values in that column.
  - Made the column `slug` on table `Person` required. This step will fail if there are existing NULL values in that column.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Person" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "birthDate" DATETIME,
    "deathDate" DATETIME,
    "bio" TEXT,
    "residence" TEXT,
    "photoMediaId" TEXT,
    "userId" TEXT,
    "pageId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Person_photoMediaId_fkey" FOREIGN KEY ("photoMediaId") REFERENCES "Media" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Person_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Person_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "Page" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Person" ("bio", "birthDate", "createdAt", "deathDate", "id", "name", "pageId", "photoMediaId", "residence", "slug", "userId") SELECT "bio", "birthDate", "createdAt", "deathDate", "id", "name", "pageId", "photoMediaId", "residence", "slug", "userId" FROM "Person";
DROP TABLE "Person";
ALTER TABLE "new_Person" RENAME TO "Person";
CREATE UNIQUE INDEX "Person_slug_key" ON "Person"("slug");
CREATE UNIQUE INDEX "Person_photoMediaId_key" ON "Person"("photoMediaId");
CREATE UNIQUE INDEX "Person_userId_key" ON "Person"("userId");
CREATE UNIQUE INDEX "Person_pageId_key" ON "Person"("pageId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
