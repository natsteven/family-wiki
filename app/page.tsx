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
    <main style={{ maxWidth: 720, margin: "2rem auto" }}>
      <h1>Welcome to the family wiki</h1>
      <p>Photos, stories, and the family tree, all in one place.</p>

      <section style={{ marginTop: 32 }}>
        <h2>Recent pages</h2>
        <ul>
          {recentPages.map((page) => (
            <li key={page.id}>
              <Link href={`/pages/${page.slug}`}>{page.title}</Link>
              {" — by "}
              {page.author.name}
            </li>
          ))}
          {recentPages.length === 0 && (
            <p>
              No pages yet. <Link href="/pages/new">Write the first one.</Link>
            </p>
          )}
        </ul>
      </section>

      <section style={{ marginTop: 32 }}>
        <h2>Recent photos</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
            gap: 8,
          }}
        >
          {recentPhotos.map((photo) => (
            <Link key={photo.id} href="/gallery">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/media/${photo.id}/thumbnail`}
                alt={photo.filename}
                style={{ width: "100%", height: 100, objectFit: "cover" }}
              />
            </Link>
          ))}
        </div>
        {recentPhotos.length === 0 && (
          <p>
            No photos yet. <Link href="/media/upload">Upload one.</Link>
          </p>
        )}
      </section>
    </main>
  );
}
