import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uniqueSlug } from "@/lib/slug";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pages = await prisma.page.findMany({
    orderBy: { updatedAt: "desc" },
    include: { author: { select: { name: true } } },
  });
  return NextResponse.json(pages);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const bodyMarkdown =
    typeof body.bodyMarkdown === "string" ? body.bodyMarkdown : "";

  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  const slug = await uniqueSlug(
    title,
    async (candidate) => (await prisma.page.findUnique({ where: { slug: candidate } })) !== null,
    "page",
  );

  const page = await prisma.page.create({
    data: {
      title,
      slug,
      bodyMarkdown,
      authorId: session.user.id,
    },
  });

  return NextResponse.json(page, { status: 201 });
}
