import { NextResponse } from "next/server";
import { getViewer, albumWhere, defaultSharing, mediaWhere, parseSharing, sharingCreate } from "@/lib/access";
import { prisma } from "@/lib/db";
import { uniqueSlug } from "@/lib/slug";

export async function GET() {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const albums = await prisma.album.findMany({
    where: albumWhere(viewer),
    orderBy: { createdAt: "desc" },
    // One photo to show for it: the first the viewer may see.
    include: {
      items: {
        where: { media: { is: mediaWhere(viewer) } },
        orderBy: { position: "asc" },
        take: 1,
        include: { media: true },
      },
    },
  });

  return NextResponse.json(albums);
}

export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) {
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

  const sharing =
    body.sharing === undefined
      ? defaultSharing(viewer.personId)
      : await parseSharing(body.sharing);
  if (!sharing) {
    return NextResponse.json({ error: "Invalid sharing settings" }, { status: 400 });
  }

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
      creatorId: viewer.userId,
      ...sharingCreate(sharing),
    },
  });

  return NextResponse.json(album, { status: 201 });
}
