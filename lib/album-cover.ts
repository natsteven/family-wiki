import type { Prisma } from "@/app/generated/prisma/client";

/**
 * What albumCover() needs. `visible` is mediaWhere(viewer): a cover the viewer
 * can't see gives way to the first photo in the album they can.
 */
export function albumCoverInclude(visible: Prisma.MediaWhereInput) {
  return {
    items: {
      where: { media: { is: { AND: [{ kind: "PHOTO" as const }, visible] } } },
      orderBy: { position: "asc" as const },
      select: { mediaId: true },
    },
  };
}

export function albumCover(album: {
  coverMediaId: string | null;
  items: { mediaId: string }[];
}): string | null {
  const chosen = album.items.find((i) => i.mediaId === album.coverMediaId);
  return (chosen ?? album.items[0])?.mediaId ?? null;
}
