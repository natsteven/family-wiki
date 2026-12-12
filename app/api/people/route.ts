import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uniqueSlug } from "@/lib/slug";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const people = await prisma.person.findMany({
    orderBy: { name: "asc" },
  });
  return NextResponse.json(people);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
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
        authorId: session.user.id!,
      },
    });
    return tx.person.create({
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
  });

  return NextResponse.json(person, { status: 201 });
}
