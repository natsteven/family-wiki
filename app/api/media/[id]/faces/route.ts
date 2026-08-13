import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/media/[id]/faces">,
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const faces = await prisma.detectedFace.findMany({
    where: { mediaId: id },
    include: { person: true, cluster: true },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(faces);
}
