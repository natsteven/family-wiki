import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uniqueSlug } from "@/lib/slug";

export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/face-clusters/[id]">,
) {
  const session = await auth();
  if (!session?.user?.id) {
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

  const cluster = await prisma.faceCluster.findUnique({
    where: { id },
    include: { faces: true },
  });
  if (!cluster) {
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
          authorId: session.user!.id!,
        },
      });
      const person = await tx.person.create({
        data: { name: newPersonName, slug, pageId: page.id },
      });
      resolvedPersonId = person.id;
    }

    await tx.faceCluster.update({
      where: { id },
      data: { personId: resolvedPersonId },
    });

    await tx.detectedFace.updateMany({
      where: { clusterId: id },
      data: {
        personId: resolvedPersonId,
        status: "CONFIRMED",
        confirmedById: session.user!.id,
        confirmedAt: new Date(),
      },
    });

    const uniqueMediaIds = [...new Set(cluster.faces.map((f) => f.mediaId))];
    for (const mediaId of uniqueMediaIds) {
      await tx.mediaTag.upsert({
        where: { mediaId_personId: { mediaId, personId: resolvedPersonId } },
        create: { mediaId, personId: resolvedPersonId, taggedById: session.user!.id! },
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
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  await prisma.$transaction([
    prisma.detectedFace.updateMany({
      where: { clusterId: id },
      data: { clusterId: null },
    }),
    prisma.faceCluster.delete({ where: { id } }),
  ]);

  return NextResponse.json({ ok: true });
}
