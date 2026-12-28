"use client";

import { createContext, useContext, useState } from "react";
import Lightbox, {
  IconButton,
  createIcon,
  useLightboxState,
} from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import Download from "yet-another-react-lightbox/plugins/download";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";
import { TagChip } from "@/app/tag-chip";
import { SharingButton } from "@/app/sharing-button";
import { PersonTagPicker } from "@/app/person-tag-picker";

export interface LightboxPhoto {
  id: string;
  filename: string;
  title?: string | null;
  /** The viewer may change who sees it. */
  canManage?: boolean;
  taggedPeople?: { id: string; slug: string; name: string }[];
}

declare module "yet-another-react-lightbox" {
  interface Labels {
    "Rotate left"?: string;
    "Rotate right"?: string;
  }
}

interface LightboxContextValue {
  open: (id: string) => void;
  // Bumped each time a photo is rotated here, so its <img>s can change URL:
  // the browser would otherwise keep showing the copy it already decoded.
  versions: Record<string, number>;
}

const LightboxContext = createContext<LightboxContextValue | null>(null);

// Material Design rotate icons (Apache 2.0).
const RotateLeftIcon = createIcon(
  "RotateLeft",
  <path d="M7.11 8.53 5.7 7.11C4.8 8.27 4.24 9.61 4.07 11h2.02c.14-.87.49-1.72 1.02-2.47zM6.09 13H4.07c.17 1.39.72 2.73 1.62 3.89l1.41-1.42c-.52-.75-.87-1.59-1.01-2.47zm1.01 5.32c1.16.9 2.51 1.44 3.9 1.61V17.9c-.87-.15-1.71-.49-2.46-1.03L7.1 18.32zM13 4.07V1L8.45 5.55 13 10V6.09c2.84.48 5 2.94 5 5.91s-2.16 5.43-5 5.91v2.02c3.95-.49 7-3.85 7-7.93s-3.05-7.44-7-7.93z" />,
);
const RotateRightIcon = createIcon(
  "RotateRight",
  <path d="M15.55 5.55 11 1v3.07C7.06 4.56 4 7.92 4 12s3.05 7.44 7 7.93v-2.02c-2.84-.48-5-2.94-5-5.91s2.16-5.43 5-5.91V10l4.55-4.45zM19.93 11c-.17-1.39-.72-2.73-1.62-3.89l-1.42 1.42c.54.75.88 1.6 1.02 2.47h2.02zM13 17.9v2.02c1.39-.17 2.74-.71 3.9-1.61l-1.44-1.44c-.75.54-1.59.89-2.46 1.03zm3.89-2.42 1.42 1.41c.9-1.16 1.45-2.5 1.62-3.89h-2.02c-.14.87-.48 1.72-1.02 2.48z" />,
);

function RotateButtons({
  photos,
  onRotated,
}: {
  photos: LightboxPhoto[];
  onRotated: (id: string) => void;
}) {
  const { currentIndex } = useLightboxState();
  const [busy, setBusy] = useState(false);
  const photo = photos[currentIndex];
  if (!photo) return null;

  async function rotate(degrees: 90 | 270) {
    setBusy(true);
    const res = await fetch(`/api/media/${photo.id}/rotate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ degrees }),
    });
    setBusy(false);
    if (res.ok) {
      onRotated(photo.id);
    } else {
      const data = await res.json().catch(() => ({}));
      window.alert(data.error ?? "Couldn't rotate this photo.");
    }
  }

  return (
    <>
      <IconButton
        label="Rotate left"
        icon={RotateLeftIcon}
        disabled={busy}
        onClick={() => rotate(270)}
      />
      <IconButton
        label="Rotate right"
        icon={RotateRightIcon}
        disabled={busy}
        onClick={() => rotate(90)}
      />
    </>
  );
}

/**
 * A photo's thumbnail that opens it in the lightbox. Its URL changes after
 * the photo is rotated there, so the grid shows the new orientation.
 */
export function LightboxThumbnail({ id, alt }: { id: string; alt: string }) {
  const ctx = useContext(LightboxContext);
  const version = ctx?.versions[id] ?? 0;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/api/media/${id}/thumbnail${version ? `?v=${version}` : ""}`}
      alt={alt}
      onClick={() => ctx?.open(id)}
      className="print aspect-square w-full cursor-pointer object-cover"
    />
  );
}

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
      {photo.canManage && (
        <SharingButton
          kind="media"
          id={photo.id}
          className="min-h-10 px-1 text-xs text-white underline underline-offset-4"
        />
      )}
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
  const [versions, setVersions] = useState<Record<string, number>>({});

  const open = (id: string) => setIndex(photos.findIndex((p) => p.id === id));
  const bumpVersion = (id: string) =>
    setVersions((v) => ({ ...v, [id]: (v[id] ?? 0) + 1 }));

  const slides = photos.map((p) => ({
    src: `/api/media/${p.id}/full${versions[p.id] ? `?v=${versions[p.id]}` : ""}`,
    alt: p.filename,
    title: p.title ?? p.filename,
    description: <PhotoTags photo={p} />,
    download: `/api/media/${p.id}/download`,
  }));

  return (
    <LightboxContext.Provider value={{ open, versions }}>
      {children}
      <Lightbox
        open={index !== null}
        index={index ?? 0}
        close={() => setIndex(null)}
        // Keep the lightbox on the photo being looked at when slides
        // re-render after a rotation.
        on={{ view: ({ index: i }) => setIndex(i) }}
        slides={slides}
        plugins={[Captions, Download]}
        toolbar={{
          buttons: [
            <RotateButtons key="rotate" photos={photos} onRotated={bumpVersion} />,
            "download",
            "close",
          ],
        }}
        captions={{ descriptionTextAlign: "center" }}
      />
    </LightboxContext.Provider>
  );
}
