import Link from "next/link";
import { canManage, mediaWhere, requireViewer } from "@/lib/access";
import { prisma } from "@/lib/db";
import { SharingButton } from "@/app/sharing-button";
import { buttonClass } from "@/lib/ui";
import { PhotoLightboxProvider } from "@/app/photo-lightbox";
import { GalleryPhoto } from "@/app/gallery/gallery-photo";

export default async function GalleryPage() {
  const viewer = await requireViewer();
  const media = await prisma.media.findMany({
    where: mediaWhere(viewer),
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
      canManage: canManage(viewer, item.uploaderId),
      taggedPeople: item.tags.map((tag) => ({
        id: tag.personId,
        slug: tag.person.slug,
        name: tag.person.name,
      })),
    }));

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">Gallery</h1>
        <Link href="/media/upload" className={buttonClass}>
          Upload
        </Link>
      </div>
      <PhotoLightboxProvider photos={photos}>
      <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4">
        {media.map((item) => (
          <div
            key={item.id}
            className="min-w-0"
          >
            {item.kind === "PHOTO" ? (
              <GalleryPhoto id={item.id} filename={item.filename} />
            ) : item.kind === "PDF" ? (
              <a
                href={`/api/media/${item.id}/full`}
                target="_blank"
                rel="noreferrer"
                className="print flex aspect-square w-full items-center justify-center text-sm text-muted hover:text-accent"
              >
                PDF
              </a>
            ) : item.kind === "VIDEO" ? (
              <video
                src={`/api/media/${item.id}/full`}
                preload="metadata"
                controls
                className="print aspect-square w-full bg-black object-contain"
              />
            ) : item.kind === "AUDIO" ? (
              <div className="print flex aspect-square w-full items-center justify-center p-2">
                <audio
                  src={`/api/media/${item.id}/full`}
                  preload="metadata"
                  controls
                  className="w-full"
                />
              </div>
            ) : (
              <a
                href={`/api/media/${item.id}/full`}
                target="_blank"
                rel="noreferrer"
                className="print flex aspect-square w-full items-center justify-center text-sm text-muted hover:text-accent"
              >
                Document
              </a>
            )}
            {item.title && (
              <div className="line-clamp-2 pt-2 text-xs text-muted" title={item.title ?? undefined}>{item.title}</div>
            )}
            {item.kind !== "PHOTO" && canManage(viewer, item.uploaderId) && (
              <SharingButton kind="media" id={item.id} className="py-1.5 text-xs text-accent hover:underline" />
            )}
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
