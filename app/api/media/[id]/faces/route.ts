import { NextResponse } from "next/server";
import { getViewer, mediaWhere } from "@/lib/access";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/media/[id]/faces">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const faces = await prisma.detectedFace.findMany({
    where: { mediaId: id, media: { is: mediaWhere(viewer) } },
    include: { person: true, cluster: true },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(faces);
}
