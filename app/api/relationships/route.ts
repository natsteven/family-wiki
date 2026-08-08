import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { RelationshipType } from "@/app/generated/prisma/client";

const VALID_TYPES = new Set<RelationshipType>([
  "PARENT_OF",
  "SPOUSE_OF",
  "EX_SPOUSE_OF",
]);

function isRelationshipType(value: unknown): value is RelationshipType {
  return typeof value === "string" && VALID_TYPES.has(value as RelationshipType);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { personAId, personBId, type } = body;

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

  const relationship = await prisma.relationship.create({
    data: { personAId, personBId, type },
  });

  return NextResponse.json(relationship, { status: 201 });
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  await prisma.relationship.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
