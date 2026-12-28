import { NextResponse } from "next/server";
import { getViewer, defaultSharing, sharingCreate } from "@/lib/access";
import { prisma } from "@/lib/db";
import { uniqueSlug } from "@/lib/slug";

export async function GET() {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const people = await prisma.person.findMany({
    orderBy: { name: "asc" },
    // Names are open to every member; the rest follows the page's visibility.
    select: { id: true, slug: true, name: true },
  });
  return NextResponse.json(people);
}

export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const bodyMarkdown =
    typeof body.bodyMarkdown === "string" ? body.bodyMarkdown : "";

  const slug = await uniqueSlug(
    name,
    async (candidate) =>
      (await prisma.person.findUnique({ where: { slug: candidate } })) !== null,
    "person",
  );

  const person = await prisma.$transaction(async (tx) => {
    const page = await tx.page.create({
      data: {
        title: name,
        slug,
        bodyMarkdown,
        authorId: viewer.userId,
      },
    });
    const created = await tx.person.create({
      data: {
        name,
        slug,
        residence: typeof body.residence === "string" ? body.residence : null,
        nickname: typeof body.nickname === "string" && body.nickname.trim() ? body.nickname.trim() : null,
        birthPlace: typeof body.birthPlace === "string" && body.birthPlace.trim() ? body.birthPlace.trim() : null,
        ownWords: typeof body.ownWords === "string" && body.ownWords.trim() ? body.ownWords.trim() : null,
        birthDate: body.birthDate ? new Date(body.birthDate) : null,
        deathDate: body.deathDate ? new Date(body.deathDate) : null,
        pageId: page.id,
      },
    });
    // Measured from the person the page is about, who didn't exist until now.
    await tx.page.update({ where: { id: page.id }, data: sharingCreate(defaultSharing(created.id)) });
    return created;
  });

  return NextResponse.json(person, { status: 201 });
}
