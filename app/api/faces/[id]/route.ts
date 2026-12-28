import { NextResponse } from "next/server";
import { getViewer, mediaWhere } from "@/lib/access";
import { prisma } from "@/lib/db";
import { refreshClusterCentroid } from "@/lib/face-matching";

export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/faces/[id]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const body = await request.json();
  const personId = typeof body.personId === "string" ? body.personId : null;
  const status = typeof body.status === "string" ? body.status : null;

  const existing = await prisma.detectedFace.findFirst({
    where: { id, media: { is: mediaWhere(viewer) } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (personId) {
    const face = await prisma.$transaction(async (tx) => {
      const updated = await tx.detectedFace.update({
        where: { id },
        data: {
          personId,
          status: "CONFIRMED",
          confirmedById: viewer.userId,
          confirmedAt: new Date(),
          clusterId: null,
        },
        include: { person: true },
      });
      await tx.mediaTag.upsert({
        where: { mediaId_personId: { mediaId: existing.mediaId, personId } },
        create: { mediaId: existing.mediaId, personId, taggedById: viewer.userId },
        update: {},
      });
      return updated;
    });

    if (existing.clusterId) {
      await refreshClusterCentroid(existing.clusterId);
    }

    return NextResponse.json(face);
  }

  if (status === "REJECTED") {
    const face = await prisma.detectedFace.update({
      where: { id },
      data: { status: "REJECTED", clusterId: null },
    });

    if (existing.clusterId) {
      await refreshClusterCentroid(existing.clusterId);
    }

    return NextResponse.json(face);
  }

  return NextResponse.json(
    { error: "personId or status: REJECTED is required" },
    { status: 400 },
  );
}
