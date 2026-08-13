import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { detectFaces, saveFaceCrop } from "@/lib/face-recognition";
import { assignToCluster, serializeEmbedding, suggestPerson } from "@/lib/face-matching";
import {
  MAX_UPLOAD_BYTES,
  mediaKindForMimeType,
  saveMediaFile,
} from "@/lib/storage";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

  const kind = mediaKindForMimeType(file.type);
  if (!kind) {
    return NextResponse.json(
      { error: `Unsupported file type: ${file.type}` },
      { status: 400 },
    );
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: `File exceeds maximum size of ${MAX_UPLOAD_BYTES} bytes` },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const { storedPath, thumbnailPath } = await saveMediaFile(buffer, file.type);

  const uniquePersonIds = [...new Set(personIds)];

  const media = await prisma.media.create({
    data: {
      filename: file.name,
      title,
      storedPath,
      thumbnailPath,
      mimeType: file.type,
      sizeBytes: file.size,
      kind,
      uploaderId: session.user.id,
      tags: {
        create: uniquePersonIds.map((personId) => ({
          personId,
          taggedById: session.user.id!,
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
