import "dotenv/config";
import { readFile } from "node:fs/promises";
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { detectFaces, saveFaceCrop } from "../lib/face-recognition";
import { assignToCluster, serializeEmbedding, suggestPerson } from "../lib/face-matching";
import { mediaFilePath } from "../lib/storage";

// One-off backfill: runs face detection over every already-uploaded PHOTO
// that doesn't have DetectedFace rows yet. Mirrors the inline pipeline in
// app/api/media/upload/route.ts, just reading the stored file from disk
// instead of a fresh upload buffer. Faces land as PENDING (with a
// suggestion or cluster, same as upload) -- nothing is auto-confirmed, so
// review still happens via /faces or the per-media tag UI.

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./data/db.sqlite",
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const media = await prisma.media.findMany({
    where: { kind: "PHOTO", detectedFaces: { none: {} } },
    orderBy: { createdAt: "asc" },
  });

  console.log(`Found ${media.length} photo(s) with no face detections yet.`);

  let processed = 0;
  let facesFound = 0;
  let failed = 0;

  for (const item of media) {
    try {
      const buffer = await readFile(mediaFilePath(item.storedPath));
      const faces = await detectFaces(buffer);

      for (const face of faces) {
        const suggestion = await suggestPerson(face.embedding);
        const clusterId = suggestion ? null : await assignToCluster(face.embedding);

        const detectedFace = await prisma.detectedFace.create({
          data: {
            mediaId: item.id,
            boxX: face.box.x,
            boxY: face.box.y,
            boxWidth: face.box.width,
            boxHeight: face.box.height,
            detectionScore: face.score,
            embedding: serializeEmbedding(face.embedding),
            clusterId,
          },
        });

        const thumbnailPath = await saveFaceCrop(buffer, face.box, detectedFace.id);
        await prisma.detectedFace.update({
          where: { id: detectedFace.id },
          data: { thumbnailPath },
        });

        facesFound++;
      }

      processed++;
      if (processed % 25 === 0) {
        console.log(`  processed ${processed}/${media.length} (${facesFound} faces so far)...`);
      }
    } catch (err) {
      failed++;
      console.warn(`  ! failed on ${item.filename} (${item.id}): ${err}`);
    }
  }

  console.log(
    `\nDone. Processed ${processed}/${media.length} photos, found ${facesFound} face(s), ${failed} failure(s).`,
  );
  console.log("Review suggestions/clusters at /faces or on individual gallery items.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
