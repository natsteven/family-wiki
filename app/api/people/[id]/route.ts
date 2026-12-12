import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/people/[id]">,
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const person = await prisma.person.findUnique({
    where: { id },
    include: {
      page: true,
      relationshipsAsA: { include: { personB: true } },
      relationshipsAsB: { include: { personA: true } },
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
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const existing = await prisma.person.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const name =
    typeof body.name === "string" && body.name.trim()
      ? body.name.trim()
      : existing.name;

  const person = await prisma.$transaction(async (tx) => {
    await tx.page.update({
      where: { id: existing.pageId },
      data: {
        title: name,
        bodyMarkdown:
          typeof body.bodyMarkdown === "string" ? body.bodyMarkdown : undefined,
      },
    });

    return tx.person.update({
      where: { id },
      data: {
        name,
        bio: typeof body.bio === "string" ? body.bio : existing.bio,
        residence: typeof body.residence === "string" ? body.residence : existing.residence,
        birthDate: body.birthDate ? new Date(body.birthDate) : existing.birthDate,
        deathDate: body.deathDate ? new Date(body.deathDate) : existing.deathDate,
      },
    });
  });

  return NextResponse.json(person);
}

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/people/[id]">,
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
