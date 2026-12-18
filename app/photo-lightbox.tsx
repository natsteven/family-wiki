"use client";

import { createContext, useContext, useState } from "react";
import Lightbox from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import Download from "yet-another-react-lightbox/plugins/download";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";
import { TagChip } from "@/app/tag-chip";
import { PersonTagPicker } from "@/app/person-tag-picker";

export interface LightboxPhoto {
  id: string;
  filename: string;
  title?: string | null;
  taggedPeople?: { id: string; slug: string; name: string }[];
}

const LightboxContext = createContext<((id: string) => void) | null>(null);

function PhotoTags({ photo }: { photo: LightboxPhoto }) {
  const taggedPeople = photo.taggedPeople ?? [];
  return (
    <div className="flex flex-wrap items-center gap-2">
      {taggedPeople.map((person) => (
        <TagChip
          key={person.id}
          id={person.id}
          slug={person.slug}
          name={person.name}
          tagEndpoint={`/api/media/${photo.id}/tags`}
        />
      ))}
      <PersonTagPicker
        tagEndpoint={`/api/media/${photo.id}/tags`}
        excludeIds={taggedPeople.map((p) => p.id)}
      />
    </div>
  );
}

export function PhotoLightboxProvider({
  photos,
  children,
}: {
  photos: LightboxPhoto[];
  children: React.ReactNode;
}) {
  const [index, setIndex] = useState<number | null>(null);

  const open = (id: string) => setIndex(photos.findIndex((p) => p.id === id));

  const slides = photos.map((p) => ({
    src: `/api/media/${p.id}/full`,
    alt: p.filename,
    title: p.title ?? p.filename,
    description: <PhotoTags photo={p} />,
    download: `/api/media/${p.id}/download`,
  }));

  return (
    <LightboxContext.Provider value={open}>
      {children}
      <Lightbox
        open={index !== null}
        index={index ?? 0}
        close={() => setIndex(null)}
        slides={slides}
        plugins={[Captions, Download]}
        captions={{ descriptionTextAlign: "center" }}
      />
    </LightboxContext.Provider>
  );
}

export function useOpenLightbox() {
  const ctx = useContext(LightboxContext);
  if (!ctx) {
    throw new Error("useOpenLightbox must be used within PhotoLightboxProvider");
  }
  return ctx;
}
