import { NextResponse } from "next/server";
import { getViewer, defaultSharing, mediaWhere, sharingCreate } from "@/lib/access";
import { prisma } from "@/lib/db";
import { uniqueSlug } from "@/lib/slug";

export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/face-clusters/[id]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const body = await request.json();
  const personId = typeof body.personId === "string" ? body.personId : null;
  const newPersonName =
    typeof body.newPersonName === "string" ? body.newPersonName.trim() : "";

  if (!personId && !newPersonName) {
    return NextResponse.json(
      { error: "personId or newPersonName is required" },
      { status: 400 },
    );
  }

  // Only the faces in photos this viewer can see are named and tagged. Any
  // others stay in the cluster, waiting for someone who can see them.
  const cluster = await prisma.faceCluster.findUnique({
    where: { id },
    include: {
      faces: { where: { media: { is: mediaWhere(viewer) } } },
      _count: { select: { faces: true } },
    },
  });
  if (!cluster || cluster.faces.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const result = await prisma.$transaction(async (tx) => {
    let resolvedPersonId = personId;

    if (!resolvedPersonId) {
      const slug = await uniqueSlug(
        newPersonName,
        async (candidate) =>
          (await tx.person.findUnique({ where: { slug: candidate } })) !== null,
        "person",
      );
      const page = await tx.page.create({
        data: {
          title: newPersonName,
          slug,
          bodyMarkdown: "",
          authorId: viewer.userId,
        },
      });
      const person = await tx.person.create({
        data: { name: newPersonName, slug, pageId: page.id },
      });
      await tx.page.update({ where: { id: page.id }, data: sharingCreate(defaultSharing(person.id)) });
      resolvedPersonId = person.id;
    }

    if (cluster.faces.length === cluster._count.faces) {
      await tx.faceCluster.update({
        where: { id },
        data: { personId: resolvedPersonId },
      });
    }

    await tx.detectedFace.updateMany({
      where: { id: { in: cluster.faces.map((f) => f.id) } },
      data: {
        personId: resolvedPersonId,
        status: "CONFIRMED",
        confirmedById: viewer.userId,
        confirmedAt: new Date(),
      },
    });

    const uniqueMediaIds = [...new Set(cluster.faces.map((f) => f.mediaId))];
    for (const mediaId of uniqueMediaIds) {
      await tx.mediaTag.upsert({
        where: { mediaId_personId: { mediaId, personId: resolvedPersonId } },
        create: { mediaId, personId: resolvedPersonId, taggedById: viewer.userId },
        update: {},
      });
    }

    return tx.person.findUnique({ where: { id: resolvedPersonId } });
  });

  return NextResponse.json(result);
}

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/face-clusters/[id]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const cluster = await prisma.faceCluster.findFirst({
    where: { id, faces: { some: { media: { is: mediaWhere(viewer) } } } },
  });
  if (!cluster) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.$transaction([
    prisma.detectedFace.updateMany({
      where: { clusterId: id },
      data: { clusterId: null },
    }),
    prisma.faceCluster.delete({ where: { id } }),
  ]);

  return NextResponse.json({ ok: true });
}
