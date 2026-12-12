-- AlterTable
ALTER TABLE "Person" ADD COLUMN "birthPlace" TEXT;
ALTER TABLE "Person" ADD COLUMN "nickname" TEXT;
ALTER TABLE "Person" ADD COLUMN "ownWords" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "lastLoginAt" DATETIME;
ALTER TABLE "User" ADD COLUMN "onboardingBannerHiddenUntil" DATETIME;
ALTER TABLE "User" ADD COLUMN "onboardingDismissedAt" DATETIME;
ALTER TABLE "User" ADD COLUMN "onboardingFinishedAt" DATETIME;

-- CreateTable
CREATE TABLE "PersonEdit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "personId" TEXT NOT NULL,
    "editorId" TEXT,
    "field" TEXT NOT NULL,
    "oldValue" TEXT,
    "newValue" TEXT,
    "source" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PersonEdit_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PersonEdit_editorId_fkey" FOREIGN KEY ("editorId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Feedback" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "category" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "pagePath" TEXT,
    "userAgent" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "routedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Feedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SiteSetting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "PersonEdit_personId_createdAt_idx" ON "PersonEdit"("personId", "createdAt");

-- CreateIndex
CREATE INDEX "PersonEdit_createdAt_idx" ON "PersonEdit"("createdAt");

-- CreateIndex
CREATE INDEX "Feedback_status_createdAt_idx" ON "Feedback"("status", "createdAt");


-- Default example page for the welcome flow: Nen (Helen Steven), if present.
-- Changeable on /admin/settings.
INSERT INTO "SiteSetting" ("key", "value", "updatedAt")
SELECT 'featuredPersonId', "id", CURRENT_TIMESTAMP FROM "Person" WHERE "slug" = 'helen-steven';
