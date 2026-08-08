import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/albums/[slug]/items">,
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const album = await prisma.album.findUnique({ where: { slug } });
  if (!album) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const mediaId = typeof body.mediaId === "string" ? body.mediaId : null;
  if (!mediaId) {
    return NextResponse.json({ error: "mediaId is required" }, { status: 400 });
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
      addedById: session.user.id,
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
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const album = await prisma.album.findUnique({ where: { slug } });
  if (!album) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const mediaId = searchParams.get("mediaId");
  if (!mediaId) {
    return NextResponse.json({ error: "mediaId is required" }, { status: 400 });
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
