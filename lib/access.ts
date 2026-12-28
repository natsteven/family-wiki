// Every check of who can see or manage a page, album or piece of media goes
// through here. Queries for these must include the matching *Where(viewer)
// filter, so a hidden item is missing everywhere. See docs/privacy.md.
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Prisma, Visibility } from "@/app/generated/prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { circleFinder, VISIBILITY_LEVELS } from "@/lib/privacy";

export interface Viewer {
  userId: string;
  personId: string | null;
  isAdmin: boolean;
  /** Anchor people whose immediate/extended family this viewer is in. */
  immediateOf: string[];
  extendedOf: string[];
}

export async function viewerFor(user: {
  id: string;
  personId: string | null;
  isAdmin: boolean;
}): Promise<Viewer> {
  const immediateOf: string[] = [];
  const extendedOf: string[] = [];
  if (user.personId && !user.isAdmin) {
    const [rels, people] = await Promise.all([
      prisma.relationship.findMany({ select: { personAId: true, personBId: true, type: true } }),
      prisma.person.findMany({ select: { id: true } }),
    ]);
    const circlesOf = circleFinder(rels);
    // From each anchor's side, not the viewer's: the circles aren't
    // symmetrical (a cousin's child is in, a parent's cousin isn't).
    for (const { id } of people) {
      const { immediate, extended } = circlesOf(id);
      if (immediate.has(user.personId)) immediateOf.push(id);
      if (extended.has(user.personId)) extendedOf.push(id);
    }
  }
  return { userId: user.id, personId: user.personId, isAdmin: user.isAdmin, immediateOf, extendedOf };
}

/** The signed-in viewer, or null. Worked out once per page render. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;
  const person = await prisma.person.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  return viewerFor({
    id: session.user.id,
    personId: person?.id ?? null,
    isAdmin: session.user.role === "ADMIN",
  });
});

/** For pages; route handlers use getViewer() and answer 401. */
export async function requireViewer(): Promise<Viewer> {
  return (await getViewer()) ?? redirect("/login");
}

// Being removed by hand beats the level; the owner is handled by the callers.
function audienceWhere(v: Viewer) {
  const byLevel = [
    { visibility: "EVERYONE" as const },
    { visibility: "IMMEDIATE" as const, anchorPersonId: { in: v.immediateOf } },
    { visibility: "EXTENDED" as const, anchorPersonId: { in: v.extendedOf } },
  ];
  if (!v.personId) return [{ OR: byLevel }];
  return [
    { accessChanges: { some: { personId: v.personId, allowed: true } } },
    { accessChanges: { none: { personId: v.personId, allowed: false } }, OR: byLevel },
  ];
}

// A person's page belongs to them once they've claimed their login; until
// then, and for every other page, to whoever wrote it.
function ownPages(userId: string): Prisma.PageWhereInput {
  return {
    OR: [
      { person: { is: { userId } } },
      {
        authorId: userId,
        OR: [
          { person: { is: null } },
          { person: { is: { userId: null } } },
          { person: { is: { user: { is: { passwordHash: null } } } } },
        ],
      },
    ],
  };
}

export function mediaWhere(v: Viewer): Prisma.MediaWhereInput {
  return v.isAdmin ? {} : { OR: [{ uploaderId: v.userId }, ...audienceWhere(v)] };
}
export function albumWhere(v: Viewer): Prisma.AlbumWhereInput {
  return v.isAdmin ? {} : { OR: [{ creatorId: v.userId }, ...audienceWhere(v)] };
}
export function pageWhere(v: Viewer): Prisma.PageWhereInput {
  return v.isAdmin ? {} : { OR: [ownPages(v.userId), ...audienceWhere(v)] };
}

/** Whether the viewer may change who sees an upload or album of `ownerId`. */
export function canManage(v: Viewer, ownerId: string): boolean {
  return v.isAdmin || v.userId === ownerId;
}
export async function canManagePage(v: Viewer, pageId: string): Promise<boolean> {
  if (v.isAdmin) return true;
  return (await prisma.page.count({ where: { AND: [{ id: pageId }, ownPages(v.userId)] } })) > 0;
}

export function findVisibleMedia(v: Viewer, id: string) {
  return prisma.media.findFirst({ where: { AND: [{ id }, mediaWhere(v)] } });
}
export function findVisibleAlbum(v: Viewer, slug: string) {
  return prisma.album.findFirst({ where: { AND: [{ slug }, albumWhere(v)] } });
}
export function findVisiblePage(v: Viewer, slug: string) {
  return prisma.page.findFirst({ where: { AND: [{ slug }, pageWhere(v)] } });
}
export async function findVisiblePageIds(v: Viewer): Promise<Set<string>> {
  const pages = await prisma.page.findMany({ where: pageWhere(v), select: { id: true } });
  return new Set(pages.map((p) => p.id));
}

// ---------------------------------------------------------------------------
// Settings

export type SharedKind = "media" | "page" | "album";

export interface Sharing {
  level: Visibility;
  anchorId: string | null;
  /** People added to or removed from what the level gives. */
  added: string[];
  removed: string[];
}

export function defaultSharing(anchorId: string | null): Sharing {
  return { level: "EXTENDED", anchorId, added: [], removed: [] };
}

function idList(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > 1000) return null;
  return value.every((v) => typeof v === "string") ? [...new Set(value as string[])] : null;
}

/** Checks a Sharing sent by a browser. Null if it isn't valid. */
export async function parseSharing(value: unknown): Promise<Sharing | null> {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const level = VISIBILITY_LEVELS.find((l) => l === v.level);
  const added = idList(v.added);
  const removed = idList(v.removed);
  const anchorId = v.anchorId === null ? null : typeof v.anchorId === "string" ? v.anchorId : undefined;
  if (!level || !added || !removed || anchorId === undefined) return null;
  if (added.some((id) => removed.includes(id))) return null;
  const ids = new Set([...added, ...removed, ...(anchorId ? [anchorId] : [])]);
  const known = await prisma.person.count({ where: { id: { in: [...ids] } } });
  return known === ids.size ? { level, anchorId, added, removed } : null;
}

function changeRows(s: Sharing) {
  return [
    ...s.added.map((personId) => ({ personId, allowed: true })),
    ...s.removed.map((personId) => ({ personId, allowed: false })),
  ];
}

/** The columns for creating an item with these settings. */
export function sharingCreate(s: Sharing) {
  return {
    visibility: s.level,
    anchorPersonId: s.anchorId,
    accessChanges: { create: changeRows(s) },
  };
}

/** Replace the settings of existing items. The caller checks canManage. */
export async function saveSharing(kind: SharedKind, ids: string[], s: Sharing) {
  const data = { visibility: s.level, anchorPersonId: s.anchorId };
  const where = { id: { in: ids } };
  const key = { media: "mediaId", page: "pageId", album: "albumId" }[kind];
  const rows = ids.flatMap((id) => changeRows(s).map((row) => ({ ...row, [key]: id })));
  await prisma.$transaction(async (tx) => {
    if (kind === "media") await tx.media.updateMany({ where, data });
    else if (kind === "album") await tx.album.updateMany({ where, data });
    // Raw, so changing who sees a page doesn't count as updating its text
    // (updatedAt drives "Recently updated").
    else {
      for (const id of ids) {
        await tx.$executeRaw`UPDATE "Page" SET "visibility" = ${s.level}, "anchorPersonId" = ${s.anchorId} WHERE "id" = ${id}`;
      }
    }
    await tx.accessChange.deleteMany({ where: { [key]: { in: ids } } });
    if (rows.length) await tx.accessChange.createMany({ data: rows });
  });
}
