import { NextResponse } from "next/server";
import { getViewer } from "@/lib/access";
import { prisma } from "@/lib/db";
import { circleFinder } from "@/lib/privacy";

// What the "who can see this" picker needs to list names: everyone in the
// tree, and who is in ?anchor='s circles (the viewer's own by default).
export async function GET(request: Request) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const [people, rels] = await Promise.all([
    prisma.person.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, deathDate: true, user: { select: { role: true } } },
    }),
    prisma.relationship.findMany({ select: { personAId: true, personBId: true, type: true } }),
  ]);
  const requested = new URL(request.url).searchParams.get("anchor") ?? viewer.personId;
  const anchorId = people.some((p) => p.id === requested) ? requested : null;
  const circles = anchorId ? circleFinder(rels)(anchorId) : null;

  return NextResponse.json({
    anchorId,
    viewerPersonId: viewer.personId,
    immediate: [...(circles?.immediate ?? [])],
    extended: [...(circles?.extended ?? [])],
    people: people.map((p) => ({
      id: p.id,
      name: p.name,
      deceased: p.deathDate !== null,
      hasLogin: p.user !== null,
      isAdmin: p.user?.role === "ADMIN",
    })),
  });
}
