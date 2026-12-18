import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { mediaFilePath } from "@/lib/storage";
import { serveFile } from "@/lib/serve-file";

export async function GET(
  request: Request,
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

  return serveFile(request, mediaFilePath(media.storedPath), {
    "Content-Type": media.mimeType,
    "Content-Disposition": `attachment; filename="${encodeURIComponent(media.filename)}"`,
  });
}
