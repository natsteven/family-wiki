"use client";

import { PhotoLightboxProvider, useOpenLightbox } from "@/app/photo-lightbox";

export interface MediaGridItem {
  id: string;
  filename: string;
  title?: string | null;
  kind: "PHOTO" | "VIDEO" | "PDF" | "AUDIO" | "DOCUMENT";
  taggedPeople?: { id: string; slug: string; name: string }[];
}

function MediaGridInner({ items }: { items: MediaGridItem[] }) {
  const openLightbox = useOpenLightbox();

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.id}
          className="min-w-0"
        >
          {item.kind === "PHOTO" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/media/${item.id}/thumbnail`}
              alt={item.filename}
              onClick={() => openLightbox(item.id)}
              className="print aspect-square w-full cursor-pointer object-cover"
            />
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
        </div>
      ))}
    </div>
  );
}

export function MediaGrid({ items }: { items: MediaGridItem[] }) {
  if (items.length === 0) {
    return <p className="text-sm text-muted">No photos yet.</p>;
  }

  const photos = items.filter((item) => item.kind === "PHOTO");

  return (
    <PhotoLightboxProvider photos={photos}>
      <MediaGridInner items={items} />
    </PhotoLightboxProvider>
  );
}
