import { NextResponse } from "next/server";
import {
  canManage,
  canManagePage,
  getViewer,
  mediaWhere,
  parseSharing,
  saveSharing,
  type Sharing,
  type SharedKind,
  type Viewer,
} from "@/lib/access";
import { prisma } from "@/lib/db";

const include = { accessChanges: { select: { personId: true, allowed: true } } } as const;
const ownerSelect = { select: { person: { select: { id: true } } } } as const;

/** The item, if this viewer may change who sees it. */
async function findManaged(viewer: Viewer, kind: string, id: string) {
  if (kind === "media") {
    const item = await prisma.media.findUnique({
      where: { id },
      include: { ...include, uploader: ownerSelect },
    });
    if (!item || !canManage(viewer, item.uploaderId)) return null;
    return { kind: "media" as SharedKind, item, ownerPersonId: item.uploader.person?.id ?? null };
  }
  if (kind === "album") {
    const item = await prisma.album.findUnique({
      where: { id },
      include: { ...include, creator: ownerSelect },
    });
    if (!item || !canManage(viewer, item.creatorId)) return null;
    return { kind: "album" as SharedKind, item, ownerPersonId: item.creator.person?.id ?? null };
  }
  if (kind === "page") {
    const item = await prisma.page.findUnique({
      where: { id },
      include: {
        ...include,
        author: ownerSelect,
        person: { select: { id: true, user: { select: { passwordHash: true } } } },
      },
    });
    if (!item || !(await canManagePage(viewer, id))) return null;
    const owner = item.person?.user?.passwordHash ? item.person : item.author.person;
    return { kind: "page" as SharedKind, item, ownerPersonId: owner?.id ?? null };
  }
  return null;
}

/** An album's media that this viewer may change along with it. */
function managedAlbumMedia(viewer: Viewer, albumId: string) {
  return prisma.media.findMany({
    where: {
      AND: [
        { albumItems: { some: { albumId } } },
        mediaWhere(viewer),
        viewer.isAdmin ? {} : { uploaderId: viewer.userId },
      ],
    },
    select: { id: true },
  });
}

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/sharing/[kind]/[id]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { kind, id } = await ctx.params;
  const found = await findManaged(viewer, kind, id);
  if (!found) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const { item } = found;
  const sharing: Sharing = {
    level: item.visibility,
    anchorId: item.anchorPersonId,
    added: item.accessChanges.filter((c) => c.allowed).map((c) => c.personId),
    removed: item.accessChanges.filter((c) => !c.allowed).map((c) => c.personId),
  };
  return NextResponse.json({
    sharing,
    ownerPersonId: found.ownerPersonId,
    itemCount: found.kind === "album" ? (await managedAlbumMedia(viewer, id)).length : 0,
  });
}

// Body: { sharing, includeItems? }. includeItems also applies the settings to
// the album's media, as far as they're the viewer's to change.
export async function PUT(
  request: Request,
  ctx: RouteContext<"/api/sharing/[kind]/[id]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { kind, id } = await ctx.params;
  const found = await findManaged(viewer, kind, id);
  if (!found) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const body = await request.json().catch(() => null);
  const sharing = await parseSharing(body?.sharing);
  if (!sharing) {
    return NextResponse.json({ error: "Invalid sharing settings" }, { status: 400 });
  }
  // Items first: if it's interrupted, the album is still as it was.
  if (found.kind === "album" && body.includeItems === true) {
    const media = await managedAlbumMedia(viewer, id);
    await saveSharing("media", media.map((m) => m.id), sharing);
  }
  await saveSharing(found.kind, [id], sharing);
  return NextResponse.json({ ok: true });
}
