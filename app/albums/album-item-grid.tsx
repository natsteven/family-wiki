"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhotoLightboxProvider, useOpenLightbox } from "@/app/photo-lightbox";

export interface AlbumItemMedia {
  id: string;
  filename: string;
  title?: string | null;
  kind: "PHOTO" | "VIDEO" | "PDF" | "AUDIO" | "DOCUMENT";
}

function AlbumItemTile({
  item,
  slug,
  isCover,
}: {
  item: AlbumItemMedia;
  slug: string;
  isCover: boolean;
}) {
  const router = useRouter();
  const openLightbox = useOpenLightbox();
  const [busy, setBusy] = useState(false);

  async function handleRemove() {
    setBusy(true);
    const res = await fetch(`/api/albums/${slug}/items?mediaId=${item.id}`, {
      method: "DELETE",
    });
    setBusy(false);
    if (res.ok) router.refresh();
  }

  async function handleSetCover() {
    setBusy(true);
    const res = await fetch(`/api/albums/${slug}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ coverMediaId: item.id }),
    });
    setBusy(false);
    if (res.ok) router.refresh();
  }

  return (
    <div className="group relative overflow-hidden rounded-lg border border-border bg-card">
      {item.kind === "PHOTO" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/media/${item.id}/thumbnail`}
          alt={item.filename}
          onClick={() => openLightbox(item.id)}
          className="h-40 w-full cursor-pointer object-cover"
        />
      ) : (
        <a
          href={`/api/media/${item.id}/full`}
          target="_blank"
          rel="noreferrer"
          className="flex h-40 w-full items-center justify-center bg-background text-sm text-muted hover:text-accent"
        >
          {item.kind}
        </a>
      )}
      {isCover && (
        <span className="absolute left-2 top-2 rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium text-accent-foreground">
          Cover
        </span>
      )}
      <div className="flex items-center justify-between gap-2 p-2 opacity-0 transition-opacity group-hover:opacity-100">
        {!isCover && item.kind === "PHOTO" && (
          <button
            type="button"
            onClick={handleSetCover}
            disabled={busy}
            className="text-[11px] text-accent hover:underline disabled:opacity-50"
          >
            Set as cover
          </button>
        )}
        <button
          type="button"
          onClick={handleRemove}
          disabled={busy}
          className="ml-auto text-[11px] text-muted hover:text-red-500 disabled:opacity-50"
        >
          Remove
        </button>
      </div>
    </div>
  );
}

export function AlbumItemGrid({
  slug,
  items,
  coverMediaId,
}: {
  slug: string;
  items: AlbumItemMedia[];
  coverMediaId: string | null;
}) {
  const photos = items.map((item) => ({
    id: item.id,
    filename: item.filename,
    title: item.title,
  }));

  if (items.length === 0) {
    return <p className="text-sm text-muted">No photos in this album yet.</p>;
  }

  return (
    <PhotoLightboxProvider photos={photos}>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        {items.map((item) => (
          <AlbumItemTile
            key={item.id}
            item={item}
            slug={slug}
            isCover={item.id === coverMediaId}
          />
        ))}
      </div>
    </PhotoLightboxProvider>
  );
}
