"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  buttonClass,
  errorTextClass,
  inputClass,
  labelClass,
  secondaryButtonClass,
} from "@/lib/ui";
import { SharingPicker, type SharingValue } from "@/app/sharing-picker";
import { DetectedFaceSummary, FaceReviewCard } from "@/app/face-review-card";

interface PersonSummary {
  id: string;
  name: string;
}

function UploadForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefillPersonId = searchParams.get("personId");

  const [file, setFile] = useState<File | null>(null);
  // Clockwise quarter turns to apply on upload, chosen in the preview.
  const [rotation, setRotation] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [people, setPeople] = useState<PersonSummary[]>([]);
  const [selectedPersonIds, setSelectedPersonIds] = useState<string[]>([]);
  // Null until changed: the server then uses the same default the picker shows.
  const [sharing, setSharing] = useState<SharingValue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [detectedFaces, setDetectedFaces] = useState<DetectedFaceSummary[] | null>(
    null,
  );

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

  // GIFs may be animated, so the server doesn't rotate them.
  const rotatable =
    file !== null && /^image\/(jpeg|png|webp)$/.test(file.type);

  function chooseFile(next: File | null) {
    setFile(next);
    setRotation(0);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(
      next && /^image\/(jpeg|png|webp)$/.test(next.type)
        ? URL.createObjectURL(next)
        : null,
    );
  }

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
    if (rotatable && rotation) {
      formData.append("rotation", String(rotation));
    }
    if (title.trim()) {
      formData.append("title", title.trim());
    }
    if (sharing) {
      formData.append("sharing", JSON.stringify(sharing));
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

    const data = await res.json();
    if (data.detectedFaces?.length > 0) {
      setDetectedFaces(data.detectedFaces);
      return;
    }

    router.push("/gallery");
    router.refresh();
  }

  if (detectedFaces) {
    return (
      <main className="mx-auto w-full max-w-md px-4 py-10 sm:px-0">
        <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">
          We spotted some faces
        </h1>
        <p className="mt-1 text-sm text-muted">
          Confirm who&apos;s in the photo, or skip and review later.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          {detectedFaces.map((face) => (
            <FaceReviewCard key={face.id} face={face} />
          ))}
        </div>
        <div className="mt-6 flex gap-3">
          <Link
            href="/gallery"
            onClick={() => router.refresh()}
            className={buttonClass}
          >
            Done
          </Link>
          <Link href="/faces" className={secondaryButtonClass}>
            Review unidentified faces later
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:px-0">
      <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">
        Upload photo, video, audio, or document
      </h1>
      {prefillPerson && (
        <p className="mt-1 text-sm text-muted">
          Uploading to: <span className="font-medium">{prefillPerson.name}</span>
        </p>
      )}
      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <input
          type="file"
          accept="image/*,video/*,audio/*,.m4a,.mp3,application/pdf,.docx"
          onChange={(e) => chooseFile(e.target.files?.[0] ?? null)}
          className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-accent file:px-3 file:py-2 file:text-sm file:font-medium file:text-accent-foreground"
        />

        {previewUrl && (
          <div className="flex flex-col items-start gap-2">
            <div className="flex h-56 w-56 items-center justify-center overflow-hidden bg-accent-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Preview"
                style={{ transform: `rotate(${rotation}deg)` }}
                className="max-h-56 max-w-56 object-contain transition-transform"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 270) % 360)}
                className={secondaryButtonClass}
              >
                ↺ Rotate left
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className={secondaryButtonClass}
              >
                Rotate right ↻
              </button>
            </div>
          </div>
        )}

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

        <SharingPicker value={sharing} onChange={setSharing} />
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
