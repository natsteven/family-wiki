import { readFile } from "node:fs/promises";
import { prisma } from "@/lib/db";
import { displayedSize, saveFaceCrop } from "@/lib/face-recognition";
import {
  canRotate,
  mediaFilePath,
  replaceMediaFile,
  rotateImage,
  writeThumbnail,
  type RotationDegrees,
} from "@/lib/storage";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Where a box lands after turning a width x height image clockwise by
 * `degrees`. Boxes are in displayed (EXIF-applied) pixels, as
 * detectFaces() stores them.
 */
export function rotateBox(
  box: Box,
  width: number,
  height: number,
  degrees: RotationDegrees,
): Box {
  if (degrees === 90) {
    return { x: height - box.y - box.height, y: box.x, width: box.height, height: box.width };
  }
  if (degrees === 180) {
    return { x: width - box.x - box.width, y: height - box.y - box.height, width: box.width, height: box.height };
  }
  return { x: box.y, y: width - box.x - box.width, width: box.height, height: box.width };
}

export class RotateError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

// Two rotations of one photo at once would both start from the same file
// and turn the face boxes twice, so refuse the second (one server process).
const inProgress = new Set<string>();

/**
 * Rotate a stored photo in place: the original, its thumbnail, and its
 * detected faces' boxes and crops. The file keeps its name (and the media
 * its URLs); browsers pick up the change by revalidating the ETag.
 */
export async function rotateMedia(mediaId: string, degrees: RotationDegrees) {
  if (inProgress.has(mediaId)) {
    throw new RotateError("This photo is already being rotated", 409);
  }
  inProgress.add(mediaId);
  try {
    const media = await prisma.media.findUnique({
      where: { id: mediaId },
      include: { detectedFaces: true },
    });
    if (!media) throw new RotateError("Not found", 404);
    if (media.kind !== "PHOTO" || !canRotate(media.mimeType)) {
      throw new RotateError("Only JPEG, PNG and WebP photos can be rotated", 400);
    }

    const original = await readFile(mediaFilePath(media.storedPath));
    const { width, height } = await displayedSize(original);
    const rotated = await rotateImage(original, media.mimeType, degrees);

    await replaceMediaFile(media.storedPath, rotated);
    const thumbnailPath = media.thumbnailPath ?? media.storedPath.replace(/\.[^.]+$/, ".thumb.webp");
    await writeThumbnail(rotated, thumbnailPath);

    const faces = media.detectedFaces.map((face) => ({
      id: face.id,
      box: rotateBox(
        { x: face.boxX, y: face.boxY, width: face.boxWidth, height: face.boxHeight },
        width,
        height,
        degrees,
      ),
    }));

    await prisma.$transaction([
      prisma.media.update({
        where: { id: mediaId },
        data: { sizeBytes: rotated.length, thumbnailPath },
      }),
      ...faces.map(({ id, box }) =>
        prisma.detectedFace.update({
          where: { id },
          data: { boxX: box.x, boxY: box.y, boxWidth: box.width, boxHeight: box.height },
        }),
      ),
    ]);

    // The crops were cut from the old orientation; recut them upright.
    for (const { id, box } of faces) {
      const facePath = await saveFaceCrop(rotated, box, id);
      await prisma.detectedFace.update({ where: { id }, data: { thumbnailPath: facePath } });
    }
  } finally {
    inProgress.delete(mediaId);
  }
}
