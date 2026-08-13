import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { refreshClusterCentroid } from "@/lib/face-matching";

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/face-clusters/[id]/faces/[faceId]">,
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, faceId } = await ctx.params;
  const face = await prisma.detectedFace.findUnique({ where: { id: faceId } });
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
