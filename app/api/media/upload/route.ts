import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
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
  const pageId = formData.get("pageId");
  const personId = formData.get("personId");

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

  const media = await prisma.media.create({
    data: {
      filename: file.name,
      storedPath,
      thumbnailPath,
      mimeType: file.type,
      sizeBytes: file.size,
      kind,
      uploaderId: session.user.id,
      pageId: typeof pageId === "string" && pageId ? pageId : null,
      personId: typeof personId === "string" && personId ? personId : null,
    },
  });

  return NextResponse.json(media, { status: 201 });
}
