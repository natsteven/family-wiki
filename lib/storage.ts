import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { fileTypeFromBuffer } from "file-type";

// Keep libvips lean on a small home server: we never reprocess the same
// image, so its operation cache (up to ~50 MB by default) is pure overhead,
// and one thread per core multiplies the working memory of each resize.
// Every sharp user imports this module, so this applies process-wide.
sharp.cache(false);
sharp.concurrency(1);

export const MEDIA_DIR = path.join(process.cwd(), "data", "media");
// Cloudflare's free plan rejects request bodies over 100 MB, so stay under it.
export const MAX_UPLOAD_BYTES = Number(
  process.env.MAX_UPLOAD_BYTES ?? 95 * 1024 * 1024,
);

const PHOTO_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
]);
const PDF_MIME_TYPES = new Set(["application/pdf"]);
const AUDIO_MIME_TYPES = new Set(["audio/mpeg", "audio/mp4"]);
const DOCUMENT_MIME_TYPES = new Set([
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export function mediaKindForMimeType(
  mimeType: string,
): "PHOTO" | "VIDEO" | "PDF" | "AUDIO" | "DOCUMENT" | null {
  if (PHOTO_MIME_TYPES.has(mimeType)) return "PHOTO";
  if (VIDEO_MIME_TYPES.has(mimeType)) return "VIDEO";
  if (PDF_MIME_TYPES.has(mimeType)) return "PDF";
  if (AUDIO_MIME_TYPES.has(mimeType)) return "AUDIO";
  if (DOCUMENT_MIME_TYPES.has(mimeType)) return "DOCUMENT";
  return null;
}

/**
 * Work out what an uploaded file really is from its contents, ignoring the
 * type the browser claimed. Returns the MIME type to store and serve, or
 * null if it isn't an allowed kind.
 */
export async function detectMimeType(
  buffer: Buffer,
  declaredType: string,
  filename: string,
): Promise<string | null> {
  const detected = await fileTypeFromBuffer(buffer);
  if (!detected) return null;

  let mime = detected.mime as string;
  // Same MP4 container: file-type reports "audio/x-m4a" for M4A-branded
  // files (iPhone Voice Memos) and "video/mp4" for audio-only files from
  // some other recorders. Store both as audio/mp4 when it's clearly audio.
  if (mime === "audio/x-m4a") mime = "audio/mp4";
  if (
    mime === "video/mp4" &&
    (declaredType.startsWith("audio/") || filename.toLowerCase().endsWith(".m4a"))
  ) {
    mime = "audio/mp4";
  }

  return mediaKindForMimeType(mime) ? mime : null;
}

function extensionForMimeType(mimeType: string): string {
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "video/webm": "webm",
    "application/pdf": "pdf",
    "audio/mpeg": "mp3",
    "audio/mp4": "m4a",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      "docx",
  };
  return map[mimeType] ?? "bin";
}

export interface SavedMediaFile {
  storedPath: string;
  thumbnailPath: string | null;
}

export async function saveMediaFile(
  buffer: Buffer,
  mimeType: string,
): Promise<SavedMediaFile> {
  await mkdir(MEDIA_DIR, { recursive: true });

  const kind = mediaKindForMimeType(mimeType);
  const ext = extensionForMimeType(mimeType);
  const id = randomUUID();
  const filename = `${id}.${ext}`;
  const fullPath = path.join(MEDIA_DIR, filename);
  await writeFile(fullPath, buffer);

  let thumbnailPath: string | null = null;
  if (kind === "PHOTO") {
    const thumbFilename = `${id}.thumb.webp`;
    const thumbFullPath = path.join(MEDIA_DIR, thumbFilename);
    await sharp(buffer)
      .resize(400, 400, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(thumbFullPath);
    thumbnailPath = thumbFilename;
  }

  return { storedPath: filename, thumbnailPath };
}

export function mediaFilePath(storedPath: string): string {
  return path.join(MEDIA_DIR, storedPath);
}
