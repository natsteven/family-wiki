"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SharingPicker, type SharingValue } from "@/app/sharing-picker";
import { inputClass, labelClass, buttonClass, errorTextClass } from "@/lib/ui";

interface AlbumFormProps {
  mode: "create" | "edit";
  slug?: string;
  initialTitle?: string;
  initialDescription?: string;
}

export function AlbumForm({
  mode,
  slug,
  initialTitle = "",
  initialDescription = "",
}: AlbumFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  // Null until changed: the server then uses the same default the picker shows.
  const [sharing, setSharing] = useState<SharingValue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const url = mode === "create" ? "/api/albums" : `/api/albums/${slug}`;
    const method = mode === "create" ? "POST" : "PUT";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, ...(sharing ? { sharing } : {}) }),
    });

    setSubmitting(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong.");
      return;
    }

    const album = await res.json();
    router.push(`/albums/${album.slug}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="title" className={labelClass}>
          Title
        </label>
        <input
          id="title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={`${inputClass} mt-1`}
        />
      </div>
      <div>
        <label htmlFor="description" className={labelClass}>
          Description (optional)
        </label>
        <textarea
          id="description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={`${inputClass} mt-1`}
        />
      </div>
      {mode === "create" && <SharingPicker value={sharing} onChange={setSharing} />}
      {error && <p className={errorTextClass}>{error}</p>}
      <button type="submit" disabled={submitting} className={`${buttonClass} self-start`}>
        {submitting ? "Saving..." : "Save"}
      </button>
    </form>
  );
}
