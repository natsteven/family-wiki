import { NextResponse } from "next/server";
import { getViewer } from "@/lib/access";
import { prisma } from "@/lib/db";
import { changeLink, LinkError, type LinkChange } from "@/lib/family-links";
import type { RelationshipType } from "@/app/generated/prisma/client";

const VALID_TYPES = new Set<RelationshipType>([
  "PARENT_OF",
  "SPOUSE_OF",
  "EX_SPOUSE_OF",
]);

function isRelationshipType(value: unknown): value is RelationshipType {
  return typeof value === "string" && VALID_TYPES.has(value as RelationshipType);
}

// Both answer { pending }: true when it's a request waiting for an admin (202).
async function respond(viewer: Parameters<typeof changeLink>[0], change: LinkChange) {
  try {
    const result = await changeLink(viewer, change);
    return NextResponse.json(result, { status: result.pending ? 202 : 200 });
  } catch (err) {
    if (err instanceof LinkError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}

export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const { personAId, personBId, type } = body ?? {};

  if (
    typeof personAId !== "string" ||
    typeof personBId !== "string" ||
    !isRelationshipType(type)
  ) {
    return NextResponse.json({ error: "Invalid relationship" }, { status: 400 });
  }
  if (personAId === personBId) {
    return NextResponse.json(
      { error: "A person cannot be related to themselves" },
      { status: 400 },
    );
  }
  if ((await prisma.person.count({ where: { id: { in: [personAId, personBId] } } })) !== 2) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return respond(viewer, { action: "ADD", type, personAId, personBId });
}

export async function DELETE(request: Request) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  const link = await prisma.relationship.findUnique({ where: { id } });
  if (!link) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { type, personAId, personBId } = link;
  return respond(viewer, { action: "REMOVE", type, personAId, personBId });
}
