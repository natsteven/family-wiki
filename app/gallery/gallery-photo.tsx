"use client";

import { LightboxThumbnail } from "@/app/photo-lightbox";

export function GalleryPhoto({
  id,
  filename,
}: {
  id: string;
  filename: string;
}) {
  return <LightboxThumbnail id={id} alt={filename} />;
}
