import { NextResponse } from "next/server";
import { getViewer, findVisibleAlbum, findVisibleMedia } from "@/lib/access";
import { prisma } from "@/lib/db";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/albums/[slug]/items">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const album = await findVisibleAlbum(viewer, slug);
  if (!album) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const mediaId = typeof body.mediaId === "string" ? body.mediaId : null;
  if (!mediaId) {
    return NextResponse.json({ error: "mediaId is required" }, { status: 400 });
  }
  if (!(await findVisibleMedia(viewer, mediaId))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const lastItem = await prisma.albumItem.findFirst({
    where: { albumId: album.id },
    orderBy: { position: "desc" },
  });
  const position = (lastItem?.position ?? -1) + 1;

  const item = await prisma.albumItem.upsert({
    where: { albumId_mediaId: { albumId: album.id, mediaId } },
    create: {
      albumId: album.id,
      mediaId,
      position,
      addedById: viewer.userId,
    },
    update: {},
    include: { media: true },
  });

  if (!album.coverMediaId) {
    await prisma.album.update({
      where: { id: album.id },
      data: { coverMediaId: mediaId },
    });
  }

  return NextResponse.json(item, { status: 201 });
}

export async function DELETE(
  request: Request,
  ctx: RouteContext<"/api/albums/[slug]/items">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const album = await findVisibleAlbum(viewer, slug);
  if (!album) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const mediaId = searchParams.get("mediaId");
  if (!mediaId) {
    return NextResponse.json({ error: "mediaId is required" }, { status: 400 });
  }
  if (!(await findVisibleMedia(viewer, mediaId))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.albumItem.deleteMany({ where: { albumId: album.id, mediaId } });

  if (album.coverMediaId === mediaId) {
    const nextItem = await prisma.albumItem.findFirst({
      where: { albumId: album.id },
      orderBy: { position: "asc" },
    });
    await prisma.album.update({
      where: { id: album.id },
      data: { coverMediaId: nextItem?.mediaId ?? null },
    });
  }

  return NextResponse.json({ ok: true });
}
