"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SharingPicker, type SharingValue } from "@/app/sharing-picker";
import { buttonClass, errorTextClass, secondaryButtonClass } from "@/lib/ui";

type Kind = "media" | "page" | "album";

/** Opens the "who can see this" settings of something that already exists. */
export function SharingButton({
  kind,
  id,
  className,
}: {
  kind: Kind;
  id: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        Who can see this
      </button>
      {open && <SharingDialog kind={kind} id={id} onClose={() => setOpen(false)} />}
    </>
  );
}

// The photo viewer listens for keys, swipes and scrolling, and React events
// from this dialog bubble up to it when it's opened from there.
const stop = (e: React.SyntheticEvent) => e.stopPropagation();
const keepEventsInside = {
  onClick: stop,
  onKeyDown: stop,
  onKeyUp: stop,
  onPointerDown: stop,
  onPointerMove: stop,
  onPointerUp: stop,
  onPointerLeave: stop,
  onPointerCancel: stop,
  onTouchStart: stop,
  onTouchMove: stop,
  onTouchEnd: stop,
  onWheel: stop,
};

function SharingDialog({ kind, id, onClose }: { kind: Kind; id: string; onClose: () => void }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [loaded, setLoaded] = useState<{
    sharing: SharingValue;
    ownerPersonId: string | null;
    itemCount: number;
  } | null>(null);
  const [value, setValue] = useState<SharingValue | null>(null);
  const [includeItems, setIncludeItems] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = `/api/sharing/${kind}/${id}`;

  useEffect(() => {
    // The browser's own modal: above the photo viewer, focus kept inside.
    ref.current?.showModal();
  }, []);

  useEffect(() => {
    fetch(url)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        setLoaded(data);
        setValue(data.sharing);
      })
      .catch(() => setError("Couldn't load this. Please try again."));
  }, [url]);

  async function save() {
    setSaving(true);
    setError(null);
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sharing: value, includeItems }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      setError("Couldn't save. Please try again.");
      return;
    }
    onClose();
    router.refresh();
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label="Who can see this"
      {...keepEventsInside}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md select-text overflow-y-auto rounded-xl border border-border bg-background p-5 text-left font-sans text-base text-foreground backdrop:bg-black/60"
    >
      {loaded && (
        <SharingPicker
          value={value}
          onChange={setValue}
          ownerPersonId={loaded.ownerPersonId}
          saved={loaded.sharing}
        />
      )}
      {!loaded && !error && <p className="text-sm text-muted">Loading…</p>}
      {loaded && loaded.itemCount > 0 && (
        <label className="mt-4 flex gap-3 border-t border-border pt-4 text-sm">
          <input
            type="checkbox"
            checked={includeItems}
            onChange={(e) => setIncludeItems(e.target.checked)}
            className="mt-0.5 shrink-0"
          />
          <span>
            Do the same for the {loaded.itemCount === 1 ? "item" : `${loaded.itemCount} items`} in
            this album that you can change
            <span className="mt-0.5 block text-muted">
              Otherwise they keep their own settings. This replaces them.
            </span>
          </span>
        </label>
      )}
      {error && <p className={`${errorTextClass} mt-4`}>{error}</p>}
      <div className="sticky -bottom-5 -mx-5 -mb-5 mt-4 flex gap-3 border-t border-border bg-background px-5 py-4">
        {loaded && (
          <button type="button" onClick={save} disabled={saving} className={buttonClass}>
            {saving ? "Saving…" : "Save"}
          </button>
        )}
        <button type="button" onClick={onClose} className={secondaryButtonClass}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}
