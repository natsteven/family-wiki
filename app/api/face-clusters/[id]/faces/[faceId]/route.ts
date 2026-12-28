import { NextResponse } from "next/server";
import { getViewer, mediaWhere } from "@/lib/access";
import { prisma } from "@/lib/db";
import { refreshClusterCentroid } from "@/lib/face-matching";

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/face-clusters/[id]/faces/[faceId]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, faceId } = await ctx.params;
  const face = await prisma.detectedFace.findFirst({
    where: { id: faceId, media: { is: mediaWhere(viewer) } },
  });
  if (!face || face.clusterId !== id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.detectedFace.update({
    where: { id: faceId },
    data: { clusterId: null },
  });

  await refreshClusterCentroid(id);

  return NextResponse.json({ ok: true });
}
