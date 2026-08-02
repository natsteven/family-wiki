import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { mediaFilePath } from "@/lib/storage";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/media/[id]/download">,
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const media = await prisma.media.findUnique({ where: { id } });
  if (!media) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const buffer = await readFile(mediaFilePath(media.storedPath));
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": media.mimeType,
      "Content-Disposition": `attachment; filename="${encodeURIComponent(media.filename)}"`,
      "Content-Length": String(media.sizeBytes),
    },
  });
}
