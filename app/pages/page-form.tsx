"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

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
      body: JSON.stringify({ title, bodyMarkdown }),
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
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        <label htmlFor="title">Title</label>
        <br />
        <input
          id="title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          style={{ width: "100%" }}
        />
      </div>
      <div>
        <label htmlFor="body">Content (Markdown)</label>
        <br />
        <textarea
          id="body"
          rows={16}
          value={bodyMarkdown}
          onChange={(e) => setBodyMarkdown(e.target.value)}
          style={{ width: "100%", fontFamily: "monospace" }}
        />
      </div>
      {error && <p style={{ color: "crimson" }}>{error}</p>}
      <button type="submit" disabled={submitting}>
        {submitting ? "Saving..." : "Save"}
      </button>
    </form>
  );
}
