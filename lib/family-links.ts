// Changes to the links between people (Relationship). Links decide who counts
// as family and so who can see what, so only admins change them directly;
// everyone else's changes wait for an admin. See docs/privacy.md.
import type { FamilyLinkAction, Prisma, RelationshipType } from "@/app/generated/prisma/client";
import type { Viewer } from "@/lib/access";
import { prisma } from "@/lib/db";

export interface LinkChange {
  action: FamilyLinkAction;
  type: RelationshipType;
  personAId: string;
  personBId: string;
}

export class LinkError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export const linkPeople = {
  personA: { select: { name: true, slug: true } },
  personB: { select: { name: true, slug: true } },
} as const;

const LINK_TEXT: Record<RelationshipType, string> = {
  PARENT_OF: "is a parent of",
  SPOUSE_OF: "is married to",
  EX_SPOUSE_OF: "is an ex-spouse of",
};

export function describeLinkChange(c: {
  action: FamilyLinkAction;
  type: RelationshipType;
  personA: { name: string };
  personB: { name: string };
}): string {
  const link = `${c.personA.name} ${LINK_TEXT[c.type]} ${c.personB.name}`;
  return c.action === "ADD" ? `Add: ${link}` : `Remove: ${link}`;
}

type Tx = Prisma.TransactionClient;

// Marriages are stored one way round but mean the same both ways. For
// parents, the reverse is a different (and contradictory) link.
function sameLink(c: LinkChange): Prisma.RelationshipWhereInput {
  const { type, personAId, personBId } = c;
  if (type === "PARENT_OF") return { type, personAId, personBId };
  return {
    type,
    OR: [
      { personAId, personBId },
      { personAId: personBId, personBId: personAId },
    ],
  };
}

async function check(tx: Tx, c: LinkChange) {
  const { type, personAId, personBId } = c;
  const exists = (await tx.relationship.count({ where: sameLink(c) })) > 0;
  if (c.action === "REMOVE") {
    if (!exists) throw new LinkError("That link has already been removed.");
    return;
  }
  if (exists) throw new LinkError("They're already linked that way.");
  if (type === "PARENT_OF") {
    const reversed = await tx.relationship.count({
      where: { type, personAId: personBId, personBId: personAId },
    });
    if (reversed) throw new LinkError("They're already linked as parent and child the other way round.");
  }
}

async function apply(tx: Tx, c: LinkChange) {
  await check(tx, c);
  if (c.action === "REMOVE") await tx.relationship.deleteMany({ where: sameLink(c) });
  else {
    const { type, personAId, personBId } = c;
    await tx.relationship.create({ data: { type, personAId, personBId } });
  }
}

/** Make the change (admin), or ask for it. Says whether it's now waiting. */
export async function changeLink(viewer: Viewer, change: LinkChange): Promise<{ pending: boolean }> {
  const { action, type, personAId, personBId } = change;
  const data = { action, type, personAId, personBId, requestedById: viewer.userId };
  return prisma.$transaction(async (tx) => {
    if (viewer.isAdmin) {
      await apply(tx, change);
      await tx.familyLinkChange.create({
        data: { ...data, status: "APPROVED", decidedById: viewer.userId, decidedAt: new Date() },
      });
      return { pending: false };
    }
    await check(tx, change);
    const waiting = await tx.familyLinkChange.count({
      where: { action, type, personAId, personBId, status: "PENDING" },
    });
    if (waiting) throw new LinkError("Someone has already asked for this. It's waiting for an admin.");
    await tx.familyLinkChange.create({ data });
    return { pending: true };
  });
}

/** An admin's answer to a request. */
export async function decideLinkChange(id: string, adminId: string, approve: boolean) {
  await prisma.$transaction(async (tx) => {
    const change = await tx.familyLinkChange.findUnique({ where: { id } });
    if (!change) throw new LinkError("Not found", 404);
    if (change.status !== "PENDING") throw new LinkError("This has already been answered.", 409);
    if (approve) await apply(tx, change);
    await tx.familyLinkChange.update({
      where: { id },
      data: { status: approve ? "APPROVED" : "DECLINED", decidedById: adminId, decidedAt: new Date() },
    });
  });
}
