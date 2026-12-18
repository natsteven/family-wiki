"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorTextClass, inputClass } from "@/lib/ui";
import { bigButtonClass } from "./welcome-controls";
import { formatDate } from "@/lib/format";
import type { QuestionStep } from "@/lib/onboarding";

const bigInput = `${inputClass} mt-2 min-h-12 text-lg`;

export type QuestionInitial = {
  nickname: string;
  birthDate: string;
  birthPlace: string;
  residence: string;
  ownWords: string;
  photoMediaId: string | null;
};

export function QuestionForm({
  question,
  personId,
  initial,
  nextHref,
  alreadyAnswered,
}: {
  question: QuestionStep;
  personId: string;
  initial: QuestionInitial;
  nextHref: string;
  /** The family tree (or an admin) already filled this in. */
  alreadyAnswered: boolean;
}) {
  const router = useRouter();
  // Answers we already have are shown for a yes/no check first, rather than
  // as a form to fill in again. The photo screen handles its own case.
  const [confirming, setConfirming] = useState(alreadyAnswered && question !== "photo");
  const [nickname, setNickname] = useState(initial.nickname);
  const [birthDate, setBirthDate] = useState(initial.birthDate);
  const [birthPlace, setBirthPlace] = useState(initial.birthPlace);
  const [residence, setResidence] = useState(initial.residence);
  const [ownWords, setOwnWords] = useState(initial.ownWords);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(body: Record<string, unknown>) {
    const res = await fetch("/api/welcome/answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, ...body }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Couldn't save that. Please try again.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (question === "nickname") await save({ nickname });
      if (question === "born") await save({ birthDate: birthDate || null, birthPlace });
      if (question === "home") await save({ residence });
      if (question === "memory") await save({ ownWords });
      if (question === "photo" && file) {
        // Upload through the normal path (type and size checks, thumbnail),
        // tagged with this person, then make it their page photo.
        const form = new FormData();
        form.append("file", file);
        form.append("personIds", personId);
        const up = await fetch("/api/media/upload", { method: "POST", body: form });
        const data = await up.json().catch(() => ({}));
        if (!up.ok) throw new Error(data.error ?? "That photo couldn't be uploaded.");
        if (data.kind !== "PHOTO") throw new Error("Please choose a photo (JPEG, PNG, WebP or GIF).");
        await save({ mediaId: data.id });
      }
      router.push(nextHref);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setSaving(false);
    }
  }

  if (confirming) {
    return (
      <div className="flex flex-col gap-5">
        <div>
          <p className="text-xl font-semibold leading-snug">{QUESTION_LABELS[question]}</p>
          <p className="mt-1 text-base text-muted">We already have this. Does it look right?</p>
        </div>
        <div className="max-h-72 overflow-y-auto whitespace-pre-line rounded-lg border border-border bg-card p-4 text-lg">
          {question === "nickname" && initial.nickname}
          {question === "home" && initial.residence}
          {question === "memory" && initial.ownWords}
          {question === "born" && (
            <>
              {initial.birthPlace}
              {initial.birthDate && (
                <span className="block text-base text-muted">
                  {formatDate(new Date(initial.birthDate))}
                </span>
              )}
            </>
          )}
        </div>
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
          <Link href={nextHref} className={bigButtonClass}>
            Yes, that&apos;s right
          </Link>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="inline-flex min-h-12 items-center justify-center rounded-md border border-border bg-card px-6 text-lg font-medium hover:border-accent"
          >
            Change it
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {question === "nickname" && (
        <Field label="What do family members call you?" example="For example: Nen, Uncle Bob, Grandpa Joe">
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={200}
            autoFocus
            className={bigInput}
          />
        </Field>
      )}

      {question === "born" && (
        <>
          <Field label="Where were you born?" example="For example: Glasgow, Scotland">
            <input
              value={birthPlace}
              onChange={(e) => setBirthPlace(e.target.value)}
              maxLength={200}
              autoFocus
              className={bigInput}
            />
          </Field>
          <Field
            label="Your birthday (optional)"
            example="Leave this blank if you'd rather not say."
          >
            <input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className={bigInput}
            />
          </Field>
        </>
      )}

      {question === "home" && (
        <Field label="Where do you live now?" example="For example: Portland, Oregon">
          <input
            value={residence}
            onChange={(e) => setResidence(e.target.value)}
            maxLength={200}
            autoFocus
            className={bigInput}
          />
        </Field>
      )}

      {question === "memory" && (
        <Field
          label="Share a favorite family memory or story."
          example="A few sentences is plenty. If you'd rather tell it out loud, call Nat and they'll add it for you."
        >
          <textarea
            value={ownWords}
            onChange={(e) => setOwnWords(e.target.value)}
            rows={7}
            maxLength={10000}
            autoFocus
            className={`${inputClass} mt-2 text-lg`}
          />
        </Field>
      )}

      {question === "photo" && (
        <Field
          label={initial.photoMediaId ? "Would you like to change your photo?" : "Would you like to add a photo of yourself?"}
          example="Any recent photo where your face is easy to see."
        >
          {initial.photoMediaId && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/media/${initial.photoMediaId}/thumbnail`}
              alt="Your current photo"
              className="mt-2 h-32 w-32 rounded-lg object-cover"
            />
          )}
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="mt-3 block text-base file:mr-3 file:min-h-12 file:rounded-md file:border-0 file:bg-accent file:px-4 file:text-base file:font-medium file:text-accent-foreground"
          />
        </Field>
      )}

      {error && <p className={`${errorTextClass} text-base`}>{error}</p>}

      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={saving || (question === "photo" && !file)}
          className={bigButtonClass}
        >
          {saving ? "Saving…" : "Next"}
        </button>
        <Link
          href={nextHref}
          className="inline-flex min-h-12 items-center justify-center px-2 text-base text-muted underline-offset-4 hover:underline"
        >
          Skip this one
        </Link>
      </div>
    </form>
  );
}

const QUESTION_LABELS: Record<Exclude<QuestionStep, "photo">, string> & { photo: string } = {
  nickname: "What do family members call you?",
  born: "Where were you born?",
  home: "Where do you live now?",
  memory: "Your favorite family memory or story",
  photo: "Your photo",
};

function Field({
  label,
  example,
  children,
}: {
  label: string;
  example: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-xl font-semibold leading-snug">{label}</span>
      <span className="mt-1 block text-base text-muted">{example}</span>
      {children}
    </label>
  );
}
