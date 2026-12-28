import { NextResponse } from "next/server";
import { getViewer, mediaWhere } from "@/lib/access";
import { prisma } from "@/lib/db";

export async function GET() {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const media = await prisma.media.findMany({
    where: mediaWhere(viewer),
    orderBy: { createdAt: "desc" },
    select: { id: true, filename: true, title: true, kind: true },
  });
  return NextResponse.json(media);
}
