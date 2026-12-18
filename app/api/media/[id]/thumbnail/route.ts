import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { mediaFilePath } from "@/lib/storage";
import { serveFile } from "@/lib/serve-file";

export async function GET(
  request: Request,
  ctx: RouteContext<"/api/media/[id]/thumbnail">,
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

  // Only photos have thumbnails. Never fall back to the original file: for
  // video and audio that meant reading hundreds of MB into memory for a
  // single <img> request.
  if (!media.thumbnailPath) {
    return NextResponse.json({ error: "No thumbnail" }, { status: 404 });
  }

  return serveFile(request, mediaFilePath(media.thumbnailPath), {
    "Content-Type": "image/webp",
    "Cache-Control": "private, no-cache",
  });
}
