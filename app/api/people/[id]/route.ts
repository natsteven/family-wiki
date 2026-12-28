import { NextResponse } from "next/server";
import { getViewer, pageWhere } from "@/lib/access";
import { prisma } from "@/lib/db";
import { applyPersonChanges, type PersonChanges } from "@/lib/person-edits";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/people/[id]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const person = await prisma.person.findFirst({
    where: { id, page: { is: pageWhere(viewer) } },
    include: {
      page: true,
      relationshipsAsA: { include: { personB: { select: { id: true, slug: true, name: true } } } },
      relationshipsAsB: { include: { personA: { select: { id: true, slug: true, name: true } } } },
    },
  });

  if (!person) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(person);
}

export async function PUT(
  request: Request,
  ctx: RouteContext<"/api/people/[id]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const existing = await prisma.person.findFirst({
    where: { id, page: { is: pageWhere(viewer) } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();

  // Only fields present in the body change. Every change is logged in
  // PersonEdit (see lib/person-edits.ts) so an admin can review and undo it.
  const changes: PersonChanges = {};
  for (const field of ["name", "nickname", "birthPlace", "residence", "bio", "ownWords", "bodyMarkdown"] as const) {
    if (typeof body[field] === "string") changes[field] = body[field];
  }
  for (const field of ["birthDate", "deathDate"] as const) {
    if (body[field] === null || body[field] === "") {
      changes[field] = null;
    } else if (typeof body[field] === "string") {
      if (Number.isNaN(new Date(body[field]).getTime())) {
        return NextResponse.json({ error: `Invalid ${field}` }, { status: 400 });
      }
      changes[field] = body[field].slice(0, 10);
    }
  }

  await applyPersonChanges(id, changes, viewer.userId, "edit");
  const person = await prisma.person.findUniqueOrThrow({ where: { id } });

  return NextResponse.json(person);
}

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/people/[id]">,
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

  const { id } = await ctx.params;
  const existing = await prisma.person.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Relationships cascade automatically. The person's page has no purpose
  // once the person is gone, so remove it too; the linked user account (if
  // any) is left alone since it may still be a valid login.
  await prisma.$transaction([
    prisma.person.delete({ where: { id } }),
    prisma.page.delete({ where: { id: existing.pageId } }),
  ]);

  return NextResponse.json({ ok: true });
}
