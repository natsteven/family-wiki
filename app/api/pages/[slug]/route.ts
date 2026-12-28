import { NextResponse } from "next/server";
import { getViewer, findVisiblePage, pageWhere } from "@/lib/access";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/pages/[slug]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const page = await prisma.page.findFirst({
    where: { AND: [{ slug }, pageWhere(viewer)] },
    include: { author: { select: { name: true } } },
  });

  if (!page) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(page);
}

export async function PUT(
  request: Request,
  ctx: RouteContext<"/api/pages/[slug]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const existing = await findVisiblePage(viewer, slug);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const title = typeof body.title === "string" ? body.title.trim() : existing.title;
  const bodyMarkdown =
    typeof body.bodyMarkdown === "string" ? body.bodyMarkdown : existing.bodyMarkdown;

  const page = await prisma.page.update({
    where: { slug },
    data: { title, bodyMarkdown },
  });

  return NextResponse.json(page);
}

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/pages/[slug]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!viewer.isAdmin) {
    return NextResponse.json(
      { error: "Only an admin can delete this." },
      { status: 403 },
    );
  }

  const { slug } = await ctx.params;
  const existing = await findVisiblePage(viewer, slug);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.page.delete({ where: { slug } });
  return NextResponse.json({ ok: true });
}
