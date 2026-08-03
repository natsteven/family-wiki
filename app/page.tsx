import Link from "next/link";
import { prisma } from "@/lib/db";

export default async function Home() {
  const [recentPages, recentPhotos] = await Promise.all([
    prisma.page.findMany({
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: { author: { select: { name: true } } },
    }),
    prisma.media.findMany({
      where: { kind: "PHOTO" },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8">
      <h1 className="text-3xl font-bold tracking-tight">
        Welcome to the family wiki
      </h1>
      <p className="mt-2 text-muted">
        Photos, stories, and the family tree, all in one place.
      </p>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Recent pages</h2>
        <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-card">
          {recentPages.map((page) => (
            <li key={page.id} className="px-4 py-3 text-sm">
              <Link
                href={`/pages/${page.slug}`}
                className="font-medium hover:underline"
              >
                {page.title}
              </Link>
              <span className="text-muted"> — by {page.author.name}</span>
            </li>
          ))}
          {recentPages.length === 0 && (
            <li className="px-4 py-3 text-sm text-muted">
              No pages yet.{" "}
              <Link href="/pages/new" className="text-accent hover:underline">
                Write the first one.
              </Link>
            </li>
          )}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Recent photos</h2>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
          {recentPhotos.map((photo) => (
            <Link
              key={photo.id}
              href="/gallery"
              className="block overflow-hidden rounded-md border border-border"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/media/${photo.id}/thumbnail`}
                alt={photo.filename}
                className="h-24 w-full object-cover"
              />
            </Link>
          ))}
        </div>
        {recentPhotos.length === 0 && (
          <p className="mt-3 text-sm text-muted">
            No photos yet.{" "}
            <Link href="/media/upload" className="text-accent hover:underline">
              Upload one.
            </Link>
          </p>
        )}
      </section>
    </main>
  );
}
