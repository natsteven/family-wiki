"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function UploadPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    setSubmitting(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch("/api/media/upload", {
      method: "POST",
      body: formData,
    });

    setSubmitting(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Upload failed.");
      return;
    }

    router.push("/gallery");
    router.refresh();
  }

  return (
    <main style={{ maxWidth: 480, margin: "2rem auto" }}>
      <h1>Upload photo or video</h1>
      <form onSubmit={handleSubmit}>
        <input
          type="file"
          accept="image/*,video/*"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        {error && <p style={{ color: "crimson" }}>{error}</p>}
        <div style={{ marginTop: 12 }}>
          <button type="submit" disabled={!file || submitting}>
            {submitting ? "Uploading..." : "Upload"}
          </button>
        </div>
      </form>
    </main>
  );
}
