import Link from "next/link";
import { prisma } from "@/lib/db";
import { buttonClass } from "@/lib/ui";
import { PersonTagPicker } from "@/app/person-tag-picker";
import { PhotoLightboxProvider } from "@/app/photo-lightbox";
import { GalleryPhoto } from "@/app/gallery/gallery-photo";
import { TagChip } from "@/app/tag-chip";

export default async function GalleryPage() {
  const media = await prisma.media.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      uploader: { select: { name: true } },
      tags: { include: { person: true } },
    },
  });

  const photos = media
    .filter((item) => item.kind === "PHOTO")
    .map((item) => ({
      id: item.id,
      filename: item.filename,
      title: item.title,
      taggedPeople: item.tags.map((tag) => ({
        id: tag.personId,
        slug: tag.person.slug,
        name: tag.person.name,
      })),
    }));

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Gallery</h1>
        <Link href="/media/upload" className={buttonClass}>
          + Upload
        </Link>
      </div>
      <PhotoLightboxProvider photos={photos}>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        {media.map((item) => (
          <div
            key={item.id}
            className="overflow-hidden rounded-lg border border-border bg-card"
          >
            {item.kind === "PHOTO" ? (
              <GalleryPhoto id={item.id} filename={item.filename} />
            ) : item.kind === "PDF" ? (
              <a
                href={`/api/media/${item.id}/full`}
                target="_blank"
                rel="noreferrer"
                className="flex h-40 w-full items-center justify-center bg-background text-sm text-muted hover:text-accent"
              >
                PDF
              </a>
            ) : item.kind === "VIDEO" ? (
              <video
                src={`/api/media/${item.id}/full`}
                controls
                className="h-40 w-full bg-black object-contain"
              />
            ) : item.kind === "AUDIO" ? (
              <div className="flex h-40 w-full items-center justify-center bg-background p-2">
                <audio
                  src={`/api/media/${item.id}/full`}
                  controls
                  className="w-full"
                />
              </div>
            ) : (
              <a
                href={`/api/media/${item.id}/full`}
                target="_blank"
                rel="noreferrer"
                className="flex h-40 w-full items-center justify-center bg-background text-sm text-muted hover:text-accent"
              >
                Document
              </a>
            )}
            <div className="p-2">
              <div className="truncate text-xs text-muted">
                {item.title ?? item.filename}
              </div>
              {item.tags.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {item.tags.map((tag) => (
                    <TagChip
                      key={tag.id}
                      id={tag.personId}
                      slug={tag.person.slug}
                      name={tag.person.name}
                      tagEndpoint={`/api/media/${item.id}/tags`}
                    />
                  ))}
                </div>
              )}
              <div className="mt-2">
                <PersonTagPicker
                  tagEndpoint={`/api/media/${item.id}/tags`}
                  excludeIds={item.tags.map((t) => t.personId)}
                />
              </div>
              <a
                href={`/api/media/${item.id}/download`}
                className="mt-2 block text-xs text-accent hover:underline"
              >
                Download
              </a>
            </div>
          </div>
        ))}
        {media.length === 0 && (
          <p className="col-span-full text-sm text-muted">
            No media uploaded yet.
          </p>
        )}
      </div>
      </PhotoLightboxProvider>
    </main>
  );
}
