"use client";

import { useOpenLightbox } from "@/app/photo-lightbox";

export function GalleryPhoto({
  id,
  filename,
}: {
  id: string;
  filename: string;
}) {
  const openLightbox = useOpenLightbox();

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/api/media/${id}/thumbnail`}
      alt={filename}
      onClick={() => openLightbox(id)}
      className="print aspect-square w-full cursor-pointer object-cover"
    />
  );
}
