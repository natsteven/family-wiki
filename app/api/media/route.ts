import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const media = await prisma.media.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, filename: true, title: true, kind: true },
  });
  return NextResponse.json(media);
}
