"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { secondaryButtonClass } from "@/lib/ui";

interface MediaSummary {
  id: string;
  filename: string;
  title: string | null;
  kind: "PHOTO" | "VIDEO" | "PDF" | "AUDIO" | "DOCUMENT";
}

export function MediaPicker({
  addEndpoint,
  excludeIds,
}: {
  addEndpoint: string; // e.g. /api/albums/<slug>/items
  excludeIds: string[]; // media already in the album
}) {
  const router = useRouter();
  const [media, setMedia] = useState<MediaSummary[]>([]);
  const [open, setOpen] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch("/api/media")
      .then((res) => res.json())
      .then((data: MediaSummary[]) => setMedia(data))
      .catch(() => setMedia([]));
  }, [open]);

  const options = media.filter((m) => !excludeIds.includes(m.id));

  async function handleAdd(mediaId: string) {
    setAddingId(mediaId);
    const res = await fetch(addEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mediaId }),
    });
    setAddingId(null);
    if (res.ok) {
      router.refresh();
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={secondaryButtonClass}
      >
        + Add photos
      </button>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm font-medium">Add media to album</span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-sm text-muted hover:text-foreground"
        >
          Close
        </button>
      </div>
      {options.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          Nothing left to add — everything is already in this album.
        </p>
      ) : (
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
          {options.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleAdd(m.id)}
              disabled={addingId === m.id}
              className="group relative overflow-hidden rounded-md border border-border disabled:opacity-50"
              title={m.title ?? m.filename}
            >
              {m.kind === "PHOTO" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/media/${m.id}/thumbnail`}
                  alt={m.filename}
                  className="h-20 w-full object-cover"
                />
              ) : (
                <div className="flex h-20 w-full items-center justify-center bg-background text-[10px] text-muted">
                  {m.kind}
                </div>
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                {addingId === m.id ? "Adding..." : "+ Add"}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
