"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SharingPicker, type SharingValue } from "@/app/sharing-picker";
import { inputClass, labelClass, buttonClass, errorTextClass } from "@/lib/ui";

interface PageFormProps {
  mode: "create" | "edit";
  slug?: string;
  initialTitle?: string;
  initialBody?: string;
}

export function PageForm({ mode, slug, initialTitle = "", initialBody = "" }: PageFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [bodyMarkdown, setBodyMarkdown] = useState(initialBody);
  // Null until changed: the server then uses the same default the picker shows.
  const [sharing, setSharing] = useState<SharingValue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const url = mode === "create" ? "/api/pages" : `/api/pages/${slug}`;
    const method = mode === "create" ? "POST" : "PUT";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, bodyMarkdown, ...(sharing ? { sharing } : {}) }),
    });

    setSubmitting(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong.");
      return;
    }

    const page = await res.json();
    router.push(`/pages/${page.slug}`);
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
        <label htmlFor="body" className={labelClass}>
          Content (Markdown)
        </label>
        <textarea
          id="body"
          rows={16}
          value={bodyMarkdown}
          onChange={(e) => setBodyMarkdown(e.target.value)}
          className={`${inputClass} mt-1 font-mono`}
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
