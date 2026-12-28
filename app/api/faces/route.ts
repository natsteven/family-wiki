import { NextResponse } from "next/server";
import { getViewer, mediaWhere } from "@/lib/access";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const clusterId = searchParams.get("clusterId");

  const faces = await prisma.detectedFace.findMany({
    where: {
      status: "PENDING",
      media: { is: mediaWhere(viewer) },
      ...(clusterId ? { clusterId } : {}),
    },
    include: { cluster: true },
    orderBy: { createdAt: "asc" },
  });

  const clustered = new Map<string, typeof faces>();
  const unclustered: typeof faces = [];

  for (const face of faces) {
    if (face.clusterId) {
      const existing = clustered.get(face.clusterId) ?? [];
      existing.push(face);
      clustered.set(face.clusterId, existing);
    } else {
      unclustered.push(face);
    }
  }

  return NextResponse.json({
    clusters: Array.from(clustered.entries()).map(([id, members]) => ({
      clusterId: id,
      faces: members,
    })),
    unclustered,
  });
}
