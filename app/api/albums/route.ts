import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uniqueSlug } from "@/lib/slug";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const albums = await prisma.album.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      coverMedia: true,
      items: {
        orderBy: { position: "asc" },
        take: 1,
        include: { media: true },
      },
    },
  });
  return NextResponse.json(albums);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  const description =
    typeof body.description === "string" && body.description.trim().length > 0
      ? body.description.trim()
      : null;

  const slug = await uniqueSlug(
    title,
    async (candidate) =>
      (await prisma.album.findUnique({ where: { slug: candidate } })) !== null,
    "album",
  );

  const album = await prisma.album.create({
    data: {
      title,
      slug,
      description,
      creatorId: session.user.id,
    },
  });

  return NextResponse.json(album, { status: 201 });
}
