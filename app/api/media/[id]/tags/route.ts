import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/media/[id]/tags">,
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const body = await request.json();
  const personId = typeof body.personId === "string" ? body.personId : null;
  if (!personId) {
    return NextResponse.json({ error: "personId is required" }, { status: 400 });
  }

  const tag = await prisma.mediaTag.upsert({
    where: { mediaId_personId: { mediaId: id, personId } },
    create: { mediaId: id, personId, taggedById: session.user.id },
    update: {},
    include: { person: true },
  });

  return NextResponse.json(tag, { status: 201 });
}

export async function DELETE(
  request: Request,
  ctx: RouteContext<"/api/media/[id]/tags">,
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const { searchParams } = new URL(request.url);
  const personId = searchParams.get("personId");
  if (!personId) {
    return NextResponse.json({ error: "personId is required" }, { status: 400 });
  }

  await prisma.mediaTag.deleteMany({ where: { mediaId: id, personId } });
  return NextResponse.json({ ok: true });
}
