import Link from "next/link";
import { notFound } from "next/navigation";
import { albumWhere, canManage, mediaWhere, requireViewer } from "@/lib/access";
import { prisma } from "@/lib/db";
import { SharingButton } from "@/app/sharing-button";
import { PersonTagPicker } from "@/app/person-tag-picker";
import { TagChip } from "@/app/tag-chip";
import { MediaPicker } from "@/app/media-picker";
import { textLinkClass } from "@/lib/ui";
import { AlbumItemGrid } from "../album-item-grid";

export default async function AlbumPage(
  props: PageProps<"/albums/[slug]">,
) {
  const { slug } = await props.params;

  const viewer = await requireViewer();
  const album = await prisma.album.findFirst({
    where: { AND: [{ slug }, albumWhere(viewer)] },
    include: {
      creator: { select: { name: true } },
      tags: { include: { person: true } },
      items: {
        where: { media: { is: mediaWhere(viewer) } },
        orderBy: { position: "asc" },
        include: { media: true },
      },
    },
  });

  if (!album) {
    notFound();
  }

  const items = album.items.map((item) => ({
    id: item.media.id,
    filename: item.media.filename,
    title: item.media.title,
    kind: item.media.kind,
    canManage: canManage(viewer, item.media.uploaderId),
  }));

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">{album.title}</h1>
        <Link
          href={`/albums/${album.slug}/edit`}
          className="text-sm text-accent hover:underline"
        >
          Edit
        </Link>
      </div>
      <p className="mt-1 text-sm text-muted">
        By {album.creator.name} — {album.items.length}{" "}
        {album.items.length === 1 ? "item" : "items"}
      </p>
      {canManage(viewer, album.creatorId) && (
        <SharingButton kind="album" id={album.id} className={`${textLinkClass} mt-2`} />
      )}
      {album.description && (
        <p className="mt-3 text-[15px] leading-7">{album.description}</p>
      )}

      <section className="mt-6 border-t border-border pt-6">
        <h2 className="text-sm font-medium text-muted">
          Tagged people
        </h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {album.tags.map((tag) => (
            <TagChip
              key={tag.id}
              id={tag.personId}
              slug={tag.person.slug}
              name={tag.person.name}
              tagEndpoint={`/api/albums/${album.slug}/tags`}
            />
          ))}
          <PersonTagPicker
            tagEndpoint={`/api/albums/${album.slug}/tags`}
            excludeIds={album.tags.map((t) => t.personId)}
          />
        </div>
      </section>

      <section className="mt-10">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-2xl font-medium tracking-tight">Photos</h2>
          <MediaPicker
            addEndpoint={`/api/albums/${album.slug}/items`}
            excludeIds={items.map((i) => i.id)}
          />
        </div>
        <div className="mt-3">
          <AlbumItemGrid
            slug={album.slug}
            items={items}
            coverMediaId={album.coverMediaId}
          />
        </div>
      </section>
    </main>
  );
}
