import Link from "next/link";
import { albumWhere, mediaWhere, requireViewer } from "@/lib/access";
import { albumCover, albumCoverInclude } from "@/lib/album-cover";
import { prisma } from "@/lib/db";
import { buttonClass } from "@/lib/ui";

export default async function AlbumsListPage() {
  const viewer = await requireViewer();
  const albums = await prisma.album.findMany({
    where: albumWhere(viewer),
    orderBy: { createdAt: "desc" },
    include: albumCoverInclude(mediaWhere(viewer)),
  });

  const covers = new Map(albums.map((album) => [album.id, albumCover(album)]));

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">Albums</h1>
        <Link href="/albums/new" className={buttonClass}>
          New album
        </Link>
      </div>
      {albums.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No albums yet.</p>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4">
          {albums.map((album) => (
            <Link
              key={album.id}
              href={`/albums/${album.slug}`}
              className="group block min-w-0"
            >
              {covers.get(album.id) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/media/${covers.get(album.id)}/thumbnail`}
                  alt={album.title}
                  className="print aspect-square w-full object-cover"
                />
              ) : (
                <div className="print flex aspect-square w-full items-center justify-center text-sm text-muted">
                  No cover
                </div>
              )}
              <div className="pt-2">
                <div className="truncate font-serif text-lg group-hover:text-accent">
                  {album.title}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
