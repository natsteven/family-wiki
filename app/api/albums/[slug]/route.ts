import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/albums/[slug]">,
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const album = await prisma.album.findUnique({
    where: { slug },
    include: {
      creator: { select: { name: true } },
      coverMedia: true,
      tags: { include: { person: true } },
      items: { orderBy: { position: "asc" }, include: { media: true } },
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
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const existing = await prisma.album.findUnique({ where: { slug } });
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
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Only an admin can delete this." },
      { status: 403 },
    );
  }

  const { slug } = await ctx.params;
  const existing = await prisma.album.findUnique({ where: { slug } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.album.delete({ where: { slug } });
  return NextResponse.json({ ok: true });
}
