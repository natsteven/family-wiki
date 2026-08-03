import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/people/[id]">,
) {
  const { id } = await ctx.params;
  const person = await prisma.person.findUnique({
    where: { id },
    include: {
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
  const person = await prisma.person.update({
    where: { id },
    data: {
      name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : existing.name,
      bio: typeof body.bio === "string" ? body.bio : existing.bio,
      residence: typeof body.residence === "string" ? body.residence : existing.residence,
      birthDate: body.birthDate ? new Date(body.birthDate) : existing.birthDate,
      deathDate: body.deathDate ? new Date(body.deathDate) : existing.deathDate,
    },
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

  const { id } = await ctx.params;
  const existing = await prisma.person.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.person.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
