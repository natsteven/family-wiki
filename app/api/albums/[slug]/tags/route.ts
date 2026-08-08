import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/albums/[slug]/tags">,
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
  const personId = typeof body.personId === "string" ? body.personId : null;
  if (!personId) {
    return NextResponse.json({ error: "personId is required" }, { status: 400 });
  }

  const tag = await prisma.albumTag.upsert({
    where: { albumId_personId: { albumId: album.id, personId } },
    create: { albumId: album.id, personId, taggedById: session.user.id },
    update: {},
    include: { person: true },
  });

  return NextResponse.json(tag, { status: 201 });
}

export async function DELETE(
  request: Request,
  ctx: RouteContext<"/api/albums/[slug]/tags">,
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
  const personId = searchParams.get("personId");
  if (!personId) {
    return NextResponse.json({ error: "personId is required" }, { status: 400 });
  }

  await prisma.albumTag.deleteMany({ where: { albumId: album.id, personId } });
  return NextResponse.json({ ok: true });
}
