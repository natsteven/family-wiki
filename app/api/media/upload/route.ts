import { NextResponse } from "next/server";
import { getViewer, defaultSharing, parseSharing, sharingCreate } from "@/lib/access";
import { prisma } from "@/lib/db";
import { detectFaces, saveFaceCrop } from "@/lib/face-recognition";
import { assignToCluster, serializeEmbedding, suggestPerson } from "@/lib/face-matching";
import {
  MAX_UPLOAD_BYTES,
  canRotate,
  detectMimeType,
  mediaKindForMimeType,
  parseRotation,
  rotateImage,
  saveMediaFile,
} from "@/lib/storage";

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// Not covered by proxy.ts (it would buffer and cut off bodies over 10 MB),
// so the session check here is the only gate: keep it before reading the
// body.
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Refuse oversized uploads before reading them into memory. The allowance
  // covers the multipart boundaries and other form fields.
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_UPLOAD_BYTES + 1024 * 1024) {
    return NextResponse.json(
      { error: `File exceeds maximum size of ${MAX_UPLOAD_BYTES} bytes` },
      { status: 413 },
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const rawTitle = formData.get("title");
  const title =
    typeof rawTitle === "string" && rawTitle.trim().length > 0
      ? rawTitle.trim()
      : null;
  const personIds = formData
    .getAll("personIds")
    .filter((v): v is string => typeof v === "string" && v.length > 0);

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: `File exceeds maximum size of ${MAX_UPLOAD_BYTES} bytes` },
      { status: 413 },
    );
  }

  // Clockwise turn chosen in the upload preview; 0 or absent for none.
  const rotation = parseRotation(formData.get("rotation") ?? 0);
  if (rotation === null) {
    return NextResponse.json(
      { error: "rotation must be 0, 90, 180 or 270" },
      { status: 400 },
    );
  }

  // Who can see it (see lib/access.ts); the uploader's extended family unless
  // the form says otherwise.
  const rawSharing = formData.get("sharing");
  const sharing =
    typeof rawSharing === "string"
      ? await parseSharing(parseJson(rawSharing))
      : defaultSharing(viewer.personId);
  if (!sharing) {
    return NextResponse.json({ error: "Invalid sharing settings" }, { status: 400 });
  }

  // Trust the file's contents, not the type the browser sent.
  let buffer: Buffer = Buffer.from(await file.arrayBuffer());
  const mimeType = await detectMimeType(buffer, file.type, file.name);
  const kind = mimeType ? mediaKindForMimeType(mimeType) : null;
  if (!mimeType || !kind) {
    return NextResponse.json(
      {
        error:
          "Unsupported file type. Upload a photo (JPEG, PNG, WebP, GIF), video (MP4, MOV, WebM), audio (MP3, M4A), PDF or Word document.",
      },
      { status: 400 },
    );
  }

  // Rotate before saving, so the file, thumbnail and face boxes all start
  // out upright.
  if (rotation && kind === "PHOTO" && canRotate(mimeType)) {
    buffer = await rotateImage(buffer, mimeType, rotation);
  }

  const { storedPath, thumbnailPath } = await saveMediaFile(buffer, mimeType);

  const uniquePersonIds = [...new Set(personIds)];

  const media = await prisma.media.create({
    data: {
      filename: file.name,
      title,
      storedPath,
      thumbnailPath,
      mimeType,
      sizeBytes: buffer.length,
      kind,
      uploaderId: viewer.userId,
      ...sharingCreate(sharing),
      tags: {
        create: uniquePersonIds.map((personId) => ({
          personId,
          taggedById: viewer.userId,
        })),
      },
    },
    include: { tags: { include: { person: true } } },
  });

  let detectedFaces: Array<{
    id: string;
    thumbnailPath: string | null;
    suggestion: { personId: string; personName: string; confidence: number } | null;
  }> = [];

  if (kind === "PHOTO") {
    const faces = await detectFaces(buffer);

    detectedFaces = await Promise.all(
      faces.map(async (face) => {
        const suggestion = await suggestPerson(face.embedding);
        const clusterId = suggestion
          ? null
          : await assignToCluster(face.embedding);

        const detectedFace = await prisma.detectedFace.create({
          data: {
            mediaId: media.id,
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

        return {
          id: detectedFace.id,
          thumbnailPath,
          suggestion: suggestion
            ? {
                personId: suggestion.personId,
                personName: suggestion.personName,
                confidence: suggestion.confidence,
              }
            : null,
        };
      }),
    );
  }

  return NextResponse.json({ ...media, detectedFaces }, { status: 201 });
}
