import "dotenv/config";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { mediaFilePath, writeThumbnail } from "../lib/storage";

// One-off: thumbnails made before writeThumbnail() applied EXIF orientation
// come out sideways for most phone photos. Rebuild the thumbnail of every
// PHOTO whose original carries a non-upright orientation tag. Safe to run
// again; pass --dry-run to only list them.

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./data/db.sqlite",
});
const prisma = new PrismaClient({ adapter });
const dryRun = process.argv.includes("--dry-run");

async function main() {
  const media = await prisma.media.findMany({
    where: { kind: "PHOTO", thumbnailPath: { not: null } },
    select: { id: true, filename: true, storedPath: true, thumbnailPath: true },
  });

  let fixed = 0;
  let failed = 0;
  for (const item of media) {
    try {
      // metadata() only reads the header, not the whole image.
      const { orientation } = await sharp(mediaFilePath(item.storedPath)).metadata();
      if (!orientation || orientation === 1) continue;
      console.log(`${dryRun ? "would fix" : "fixing"} ${item.filename} (orientation ${orientation})`);
      if (!dryRun) {
        const buffer = await readFile(mediaFilePath(item.storedPath));
        await writeThumbnail(buffer, item.thumbnailPath!);
      }
      fixed++;
    } catch (err) {
      failed++;
      console.error(`failed on ${item.id} (${item.filename}):`, err);
    }
  }

  console.log(
    `${media.length} photo(s) checked, ${fixed} ${dryRun ? "to fix" : "fixed"}, ${failed} failed.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
