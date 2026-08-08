import "dotenv/config";
import { readdirSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { uniqueSlug } from "../lib/slug";

// One-off: creates one Album per top-level subdirectory of the nen archive
// (see scripts/import-nen-media.ts, which already imported every file as
// Media tagged to Helen Steven). Matches source files back to their Media
// row by filename -- safe because the 499 nen-imported Media rows have no
// filename collisions among themselves (verified separately). Loose files
// directly in the nen root (no subfolder) are intentionally left out of
// every album.
const SOURCE_DIR = "/Users/nathanaelsteven/Repos/nen";
const PERSON_ID = "20d85f4e-cb02-4645-af31-2d49359fa89f"; // Helen Steven
const IMPORT_CUTOFF = new Date("2026-08-08T00:00:00Z"); // nen import batch start

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./data/db.sqlite",
});
const prisma = new PrismaClient({ adapter });

// Mirrors import-nen-media.ts's filename transform: sips-converted formats
// land in the DB with a .jpg extension instead of their original one.
const SIPS_CONVERT_EXTS = new Set([".heic", ".cr2", ".bmp"]);

function importedFilenameFor(sourceFile: string): string {
  const ext = path.extname(sourceFile).toLowerCase();
  if (SIPS_CONVERT_EXTS.has(ext)) {
    return `${path.basename(sourceFile, ext)}.jpg`;
  }
  return path.basename(sourceFile);
}

function walk(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

async function main() {
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  if (!admin) {
    throw new Error("No ADMIN user found -- run `npm run seed` first.");
  }

  const person = await prisma.person.findUnique({ where: { id: PERSON_ID } });
  if (!person) {
    throw new Error(`Person ${PERSON_ID} not found.`);
  }

  const allFiles = walk(SOURCE_DIR).filter(
    (f) => path.extname(f).toLowerCase() !== ".zip",
  );

  const byFolder = new Map<string, string[]>();
  for (const filePath of allFiles) {
    const rel = path.relative(SOURCE_DIR, filePath);
    const parts = rel.split(path.sep);
    if (parts.length < 2) continue; // loose root file, no subfolder -- skip
    const folder = parts[0];
    if (!byFolder.has(folder)) byFolder.set(folder, []);
    byFolder.get(folder)!.push(importedFilenameFor(filePath));
  }

  const nenMedia = await prisma.media.findMany({
    where: { createdAt: { gte: IMPORT_CUTOFF } },
    select: { id: true, filename: true, createdAt: true },
  });
  const mediaByFilename = new Map(nenMedia.map((m) => [m.filename, m]));

  for (const [folder, filenames] of byFolder) {
    const mediaIds: string[] = [];
    for (const filename of filenames) {
      const media = mediaByFilename.get(filename);
      if (!media) {
        console.warn(`  ! no Media row found for "${filename}" in ${folder}`);
        continue;
      }
      mediaIds.push(media.id);
    }

    if (mediaIds.length === 0) {
      console.warn(`  ! skipping "${folder}" -- no matched media`);
      continue;
    }

    // Preserve original import order within the album (mirrors directory
    // traversal order, since createdAt was set at insert time).
    const orderedIds = nenMedia
      .filter((m) => mediaIds.includes(m.id))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((m) => m.id);

    const slug = await uniqueSlug(
      folder,
      async (candidate) =>
        (await prisma.album.findUnique({ where: { slug: candidate } })) !==
        null,
      "album",
    );

    const album = await prisma.album.create({
      data: {
        title: folder,
        slug,
        creatorId: admin.id,
        coverMediaId: orderedIds[0],
        items: {
          create: orderedIds.map((mediaId, index) => ({
            mediaId,
            position: index,
            addedById: admin.id,
          })),
        },
        tags: {
          create: [{ personId: person.id, taggedById: admin.id }],
        },
      },
    });

    console.log(
      `  created album "${album.title}" (${orderedIds.length} items)`,
    );
  }

  console.log("\nDone.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
