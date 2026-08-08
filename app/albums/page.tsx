import Link from "next/link";
import { prisma } from "@/lib/db";
import { buttonClass } from "@/lib/ui";

export default async function AlbumsListPage() {
  const albums = await prisma.album.findMany({
    orderBy: { createdAt: "desc" },
    include: { coverMedia: true },
  });

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Albums</h1>
        <Link href="/albums/new" className={buttonClass}>
          + New album
        </Link>
      </div>
      {albums.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No albums yet.</p>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {albums.map((album) => (
            <Link
              key={album.id}
              href={`/albums/${album.slug}`}
              className="overflow-hidden rounded-lg border border-border bg-card"
            >
              {album.coverMedia && album.coverMedia.kind === "PHOTO" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/media/${album.coverMedia.id}/thumbnail`}
                  alt={album.title}
                  className="h-40 w-full object-cover"
                />
              ) : (
                <div className="flex h-40 w-full items-center justify-center bg-background text-sm text-muted">
                  No cover
                </div>
              )}
              <div className="p-2">
                <div className="truncate text-sm font-medium">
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
