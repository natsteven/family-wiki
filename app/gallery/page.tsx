import Link from "next/link";
import { prisma } from "@/lib/db";

export default async function GalleryPage() {
  const media = await prisma.media.findMany({
    orderBy: { createdAt: "desc" },
    include: { uploader: { select: { name: true } } },
  });

  return (
    <main style={{ maxWidth: 960, margin: "2rem auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Gallery</h1>
        <Link href="/media/upload">+ Upload</Link>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
          gap: 12,
          marginTop: 16,
        }}
      >
        {media.map((item) => (
          <div key={item.id} style={{ textAlign: "center" }}>
            {item.kind === "PHOTO" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/media/${item.id}/thumbnail`}
                alt={item.filename}
                style={{ width: "100%", height: 160, objectFit: "cover" }}
              />
            ) : (
              <div
                style={{
                  width: "100%",
                  height: 160,
                  background: "#eee",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                Video
              </div>
            )}
            <div style={{ fontSize: 12 }}>{item.filename}</div>
            <a href={`/api/media/${item.id}/download`}>Download</a>
          </div>
        ))}
        {media.length === 0 && <p>No media uploaded yet.</p>}
      </div>
    </main>
  );
}
