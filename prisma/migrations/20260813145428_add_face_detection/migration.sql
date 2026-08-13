-- CreateTable
CREATE TABLE "DetectedFace" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mediaId" TEXT NOT NULL,
    "boxX" REAL NOT NULL,
    "boxY" REAL NOT NULL,
    "boxWidth" REAL NOT NULL,
    "boxHeight" REAL NOT NULL,
    "detectionScore" REAL NOT NULL,
    "thumbnailPath" TEXT,
    "embedding" TEXT NOT NULL,
    "personId" TEXT,
    "confirmedById" TEXT,
    "confirmedAt" DATETIME,
    "clusterId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DetectedFace_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DetectedFace_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "DetectedFace_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "DetectedFace_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "FaceCluster" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FaceCluster" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "centroid" TEXT NOT NULL,
    "personId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FaceCluster_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "DetectedFace_mediaId_idx" ON "DetectedFace"("mediaId");

-- CreateIndex
CREATE INDEX "DetectedFace_personId_idx" ON "DetectedFace"("personId");

-- CreateIndex
CREATE INDEX "DetectedFace_clusterId_idx" ON "DetectedFace"("clusterId");
