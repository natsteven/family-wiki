import { NextResponse } from "next/server";
import { getViewer, mediaWhere } from "@/lib/access";
import { prisma } from "@/lib/db";
import { refreshClusterCentroid } from "@/lib/face-matching";

export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const clusterAId = typeof body.clusterAId === "string" ? body.clusterAId : null;
  const clusterBId = typeof body.clusterBId === "string" ? body.clusterBId : null;

  if (!clusterAId || !clusterBId || clusterAId === clusterBId) {
    return NextResponse.json(
      { error: "clusterAId and clusterBId (distinct) are required" },
      { status: 400 },
    );
  }

  const visible = { faces: { some: { media: { is: mediaWhere(viewer) } } } };
  const [clusterA, clusterB] = await Promise.all([
    prisma.faceCluster.findFirst({ where: { id: clusterAId, ...visible } }),
    prisma.faceCluster.findFirst({ where: { id: clusterBId, ...visible } }),
  ]);
  if (!clusterA || !clusterB) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.$transaction([
    prisma.detectedFace.updateMany({
      where: { clusterId: clusterBId },
      data: { clusterId: clusterAId },
    }),
    prisma.faceCluster.delete({ where: { id: clusterBId } }),
  ]);

  await refreshClusterCentroid(clusterAId);

  return NextResponse.json({ ok: true, clusterId: clusterAId });
}
