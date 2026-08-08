"use client";

import { PhotoLightboxProvider, useOpenLightbox } from "@/app/photo-lightbox";
import { TagChip } from "@/app/tag-chip";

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
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.id}
          className="overflow-hidden rounded-lg border border-border bg-card"
        >
          {item.kind === "PHOTO" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/media/${item.id}/thumbnail`}
              alt={item.filename}
              onClick={() => openLightbox(item.id)}
              className="h-40 w-full cursor-pointer object-cover"
            />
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
            {item.taggedPeople && item.taggedPeople.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1">
                {item.taggedPeople.map((p) => (
                  <TagChip
                    key={p.id}
                    id={p.id}
                    slug={p.slug}
                    name={p.name}
                    tagEndpoint={`/api/media/${item.id}/tags`}
                  />
                ))}
              </div>
            )}
            <a
              href={`/api/media/${item.id}/download`}
              className="mt-1 block text-xs text-accent hover:underline"
            >
              Download
            </a>
          </div>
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
