import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

export const MEDIA_DIR = path.join(process.cwd(), "data", "media");
export const MAX_UPLOAD_BYTES = Number(
  process.env.MAX_UPLOAD_BYTES ?? 200 * 1024 * 1024,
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
const AUDIO_MIME_TYPES = new Set(["audio/mpeg"]);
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
