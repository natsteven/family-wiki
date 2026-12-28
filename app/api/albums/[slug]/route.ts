import { NextResponse } from "next/server";
import { getViewer, albumWhere, findVisibleAlbum, findVisibleMedia, mediaWhere } from "@/lib/access";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/albums/[slug]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const album = await prisma.album.findFirst({
    where: { AND: [{ slug }, albumWhere(viewer)] },
    include: {
      creator: { select: { name: true } },
      tags: { include: { person: true } },
      items: {
        where: { media: { is: mediaWhere(viewer) } },
        orderBy: { position: "asc" },
        include: { media: true },
      },
    },
  });

  if (!album) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(album);
}

export async function PUT(
  request: Request,
  ctx: RouteContext<"/api/albums/[slug]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const existing = await findVisibleAlbum(viewer, slug);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const title =
    typeof body.title === "string" && body.title.trim().length > 0
      ? body.title.trim()
      : existing.title;
  const description =
    typeof body.description === "string"
      ? body.description.trim() || null
      : existing.description;
  const coverMediaId =
    typeof body.coverMediaId === "string"
      ? body.coverMediaId
      : body.coverMediaId === null
        ? null
        : existing.coverMediaId;

  if (
    coverMediaId &&
    coverMediaId !== existing.coverMediaId &&
    !(await findVisibleMedia(viewer, coverMediaId))
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const album = await prisma.album.update({
    where: { slug },
    data: { title, description, coverMediaId },
  });

  return NextResponse.json(album);
}

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/albums/[slug]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!viewer.isAdmin) {
    return NextResponse.json(
      { error: "Only an admin can delete this." },
      { status: 403 },
    );
  }

  const { slug } = await ctx.params;
  const existing = await findVisibleAlbum(viewer, slug);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.album.delete({ where: { slug } });
  return NextResponse.json({ ok: true });
}
