import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { mediaFilePath } from "@/lib/storage";
import { serveFile } from "@/lib/serve-file";

export async function GET(
  request: Request,
  ctx: RouteContext<"/api/faces/[id]/thumbnail">,
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const face = await prisma.detectedFace.findUnique({ where: { id } });
  if (!face || !face.thumbnailPath) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return serveFile(request, mediaFilePath(face.thumbnailPath), {
    "Content-Type": "image/webp",
    "Cache-Control": "private, no-cache",
  });
}
