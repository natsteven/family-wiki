"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SharingButton } from "@/app/sharing-button";
import { LightboxThumbnail, PhotoLightboxProvider } from "@/app/photo-lightbox";

export interface AlbumItemMedia {
  id: string;
  filename: string;
  title?: string | null;
  /** The viewer may change who sees it. */
  canManage?: boolean;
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
    <div className="group relative min-w-0">
      {item.kind === "PHOTO" ? (
        <LightboxThumbnail id={item.id} alt={item.filename} />
      ) : (
        <a
          href={`/api/media/${item.id}/full`}
          target="_blank"
          rel="noreferrer"
          className="print flex aspect-square w-full items-center justify-center text-sm text-muted hover:text-accent"
        >
          {item.kind}
        </a>
      )}
      {item.kind !== "PHOTO" && item.canManage && (
        <SharingButton kind="media" id={item.id} className="py-1.5 text-xs text-accent hover:underline" />
      )}
      {isCover && (
        <span className="absolute left-3 top-3 rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium text-accent-foreground">
          Cover
        </span>
      )}
      <div className="flex items-center justify-between gap-2 pt-1 md:opacity-0 md:transition-opacity md:group-hover:opacity-100 md:group-focus-within:opacity-100">
        {!isCover && item.kind === "PHOTO" && (
          <button
            type="button"
            onClick={handleSetCover}
            disabled={busy}
            className="py-1.5 text-xs text-accent hover:underline disabled:opacity-50"
          >
            Set as cover
          </button>
        )}
        <button
          type="button"
          onClick={handleRemove}
          disabled={busy}
          className="ml-auto py-1.5 text-xs text-muted hover:text-red-500 disabled:opacity-50"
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
    canManage: item.canManage,
  }));

  if (items.length === 0) {
    return <p className="text-sm text-muted">No photos in this album yet.</p>;
  }

  return (
    <PhotoLightboxProvider photos={photos}>
      <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 md:grid-cols-4">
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
