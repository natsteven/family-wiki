import { NextResponse } from "next/server";
import { getViewer, mediaWhere } from "@/lib/access";
import { prisma } from "@/lib/db";
import { mediaFilePath } from "@/lib/storage";
import { serveFile } from "@/lib/serve-file";

export async function GET(
  request: Request,
  ctx: RouteContext<"/api/faces/[id]/thumbnail">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const face = await prisma.detectedFace.findFirst({
    where: { id, media: { is: mediaWhere(viewer) } },
  });
  if (!face || !face.thumbnailPath) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return serveFile(request, mediaFilePath(face.thumbnailPath), {
    "Content-Type": "image/webp",
    "Cache-Control": "private, no-cache",
  });
}
