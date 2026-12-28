import { NextResponse } from "next/server";
import { getViewer, findVisibleMedia } from "@/lib/access";
import { prisma } from "@/lib/db";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/media/[id]/tags">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!(await findVisibleMedia(viewer, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const body = await request.json();
  const personId = typeof body.personId === "string" ? body.personId : null;
  if (!personId) {
    return NextResponse.json({ error: "personId is required" }, { status: 400 });
  }

  const tag = await prisma.mediaTag.upsert({
    where: { mediaId_personId: { mediaId: id, personId } },
    create: { mediaId: id, personId, taggedById: viewer.userId },
    update: {},
    include: { person: true },
  });

  return NextResponse.json(tag, { status: 201 });
}

export async function DELETE(
  request: Request,
  ctx: RouteContext<"/api/media/[id]/tags">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!(await findVisibleMedia(viewer, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const { searchParams } = new URL(request.url);
  const personId = searchParams.get("personId");
  if (!personId) {
    return NextResponse.json({ error: "personId is required" }, { status: 400 });
  }

  await prisma.mediaTag.deleteMany({ where: { mediaId: id, personId } });
  return NextResponse.json({ ok: true });
}
