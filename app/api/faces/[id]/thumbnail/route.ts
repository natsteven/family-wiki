import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { mediaFilePath } from "@/lib/storage";

export async function GET(
  _request: Request,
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

  const buffer = await readFile(mediaFilePath(face.thumbnailPath));
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, max-age=86400",
    },
  });
}
