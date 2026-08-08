"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { buttonClass, errorTextClass, inputClass, labelClass } from "@/lib/ui";

interface PersonSummary {
  id: string;
  name: string;
}

function UploadForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefillPersonId = searchParams.get("personId");

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [people, setPeople] = useState<PersonSummary[]>([]);
  const [selectedPersonIds, setSelectedPersonIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/people")
      .then((res) => res.json())
      .then((data: PersonSummary[]) => {
        setPeople(data);
        if (prefillPersonId && data.some((p) => p.id === prefillPersonId)) {
          setSelectedPersonIds([prefillPersonId]);
        }
      })
      .catch(() => setPeople([]));
  }, [prefillPersonId]);

  const prefillPerson = people.find((p) => p.id === prefillPersonId);

  function togglePerson(id: string) {
    setSelectedPersonIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    setSubmitting(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);
    if (title.trim()) {
      formData.append("title", title.trim());
    }
    for (const personId of selectedPersonIds) {
      formData.append("personIds", personId);
    }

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
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:px-0">
      <h1 className="text-2xl font-bold tracking-tight">
        Upload photo, video, or PDF
      </h1>
      {prefillPerson && (
        <p className="mt-1 text-sm text-muted">
          Uploading to: <span className="font-medium">{prefillPerson.name}</span>
        </p>
      )}
      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <input
          type="file"
          accept="image/*,video/*,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-accent file:px-3 file:py-2 file:text-sm file:font-medium file:text-accent-foreground"
        />

        <div>
          <label className={labelClass} htmlFor="title">
            Title (optional)
          </label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`${inputClass} mt-1`}
          />
        </div>

        {people.length > 0 && (
          <div>
            <span className={labelClass}>Tag people</span>
            <div className={`${inputClass} mt-1 flex max-h-40 flex-col gap-1 overflow-y-auto py-2`}>
              {people.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedPersonIds.includes(p.id)}
                    onChange={() => togglePerson(p.id)}
                  />
                  {p.name}
                </label>
              ))}
            </div>
          </div>
        )}

        {error && <p className={errorTextClass}>{error}</p>}
        <button
          type="submit"
          disabled={!file || submitting}
          className={`${buttonClass} self-start`}
        >
          {submitting ? "Uploading..." : "Upload"}
        </button>
      </form>
    </main>
  );
}

export default function UploadPage() {
  return (
    <Suspense fallback={null}>
      <UploadForm />
    </Suspense>
  );
}
