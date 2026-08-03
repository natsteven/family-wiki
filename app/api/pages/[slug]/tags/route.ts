import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/pages/[slug]/tags">,
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const page = await prisma.page.findUnique({ where: { slug } });
  if (!page) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const personId = typeof body.personId === "string" ? body.personId : null;
  if (!personId) {
    return NextResponse.json({ error: "personId is required" }, { status: 400 });
  }

  const tag = await prisma.pageTag.upsert({
    where: { pageId_personId: { pageId: page.id, personId } },
    create: { pageId: page.id, personId, taggedById: session.user.id },
    update: {},
    include: { person: true },
  });

  return NextResponse.json(tag, { status: 201 });
}

export async function DELETE(
  request: Request,
  ctx: RouteContext<"/api/pages/[slug]/tags">,
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const page = await prisma.page.findUnique({ where: { slug } });
  if (!page) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const personId = searchParams.get("personId");
  if (!personId) {
    return NextResponse.json({ error: "personId is required" }, { status: 400 });
  }

  await prisma.pageTag.deleteMany({ where: { pageId: page.id, personId } });
  return NextResponse.json({ ok: true });
}
