import "dotenv/config";
import { readFileSync } from "node:fs";
import { readdir, stat, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { saveMediaFile } from "../lib/storage";

// One-off importer: bulk-loads every file under the nen archive folder as
// Media, tagged to a single hardcoded Person (Helen Steven / "Nen"). HEIC,
// CR2 (raw), and BMP images have no sharp/libvips support in this
// environment, so they're pre-converted to JPEG via macOS `sips` before
// going through the normal saveMediaFile path.
const SOURCE_DIR = "/Users/nathanaelsteven/Repos/nen";
const PERSON_ID = "20d85f4e-cb02-4645-af31-2d49359fa89f"; // Helen Steven

const execFileAsync = promisify(execFile);

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./data/db.sqlite",
});
const prisma = new PrismaClient({ adapter });

const EXT_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".pdf": "application/pdf",
  ".mp3": "audio/mpeg",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

// Converted to JPEG via `sips` before import -- no direct decoder available.
const SIPS_CONVERT_EXTS = new Set([".heic", ".cr2", ".bmp"]);

const SKIP_EXTS = new Set([".zip"]);

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full)));
    } else if (entry.isFile()) {
      files.push(full);
    }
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

  const allFiles = await walk(SOURCE_DIR);
  const tmpDir = await mkdtemp(path.join(tmpdir(), "nen-import-"));

  let imported = 0;
  let skipped = 0;

  try {
    for (const filePath of allFiles) {
      const ext = path.extname(filePath).toLowerCase();

      if (SKIP_EXTS.has(ext)) {
        console.log(`  skip (archive): ${filePath}`);
        skipped++;
        continue;
      }

      let sourcePath = filePath;
      let mimeType = EXT_MIME[ext];
      let filename = path.basename(filePath);

      if (SIPS_CONVERT_EXTS.has(ext)) {
        const convertedPath = path.join(
          tmpDir,
          `${path.basename(filePath, ext)}.jpg`,
        );
        try {
          await execFileAsync("sips", [
            "-s",
            "format",
            "jpeg",
            filePath,
            "--out",
            convertedPath,
          ]);
        } catch (err) {
          console.warn(`  ! sips conversion failed for ${filePath}: ${err}`);
          skipped++;
          continue;
        }
        sourcePath = convertedPath;
        mimeType = "image/jpeg";
        filename = `${path.basename(filePath, ext)}.jpg`;
      }

      if (!mimeType) {
        console.warn(`  ! unsupported extension, skipping: ${filePath}`);
        skipped++;
        continue;
      }

      const buffer = readFileSync(sourcePath);
      const fileStat = await stat(sourcePath);

      const { storedPath, thumbnailPath } = await saveMediaFile(
        buffer,
        mimeType,
      );

      const kind =
        mimeType === "image/jpeg" ||
        mimeType === "image/png" ||
        mimeType === "image/webp" ||
        mimeType === "image/gif"
          ? "PHOTO"
          : mimeType.startsWith("video/")
            ? "VIDEO"
            : mimeType === "application/pdf"
              ? "PDF"
              : mimeType === "audio/mpeg"
                ? "AUDIO"
                : "DOCUMENT";

      await prisma.media.create({
        data: {
          filename,
          storedPath,
          thumbnailPath,
          mimeType,
          sizeBytes: fileStat.size,
          kind,
          uploaderId: admin.id,
          tags: {
            create: [{ personId: person.id, taggedById: admin.id }],
          },
        },
      });

      imported++;
      if (imported % 25 === 0) console.log(`  imported ${imported}...`);
    }
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }

  console.log(
    `\nDone. Imported ${imported} files, skipped ${skipped}, all tagged to ${person.name}.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
