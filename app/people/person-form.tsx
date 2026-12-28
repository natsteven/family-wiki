"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  inputClass,
  labelClass,
  buttonClass,
  secondaryButtonClass,
  errorTextClass,
} from "@/lib/ui";

interface PersonSummary {
  id: string;
  name: string;
}

type RelationType = "PARENT_OF" | "SPOUSE_OF" | "EX_SPOUSE_OF";

interface ExistingRelation {
  id: string;
  type: RelationType;
  label: string;
  otherPersonName: string;
}

interface PersonFormProps {
  mode: "create" | "edit";
  personId?: string;
  initialName?: string;
  initialResidence?: string;
  initialNickname?: string;
  initialBirthPlace?: string;
  initialOwnWords?: string;
  initialBirthDate?: string;
  initialDeathDate?: string;
  initialBodyMarkdown?: string;
  otherPeople?: PersonSummary[];
  existingRelations?: ExistingRelation[];
  /** Changes to this person's links that an admin hasn't looked at yet. */
  pendingLinks?: { id: string; text: string }[];
  /** Admins change family links directly; other people's changes are requests. */
  canEditLinks?: boolean;
  /** Only admins can delete people; the API enforces this too. */
  canDelete?: boolean;
  /** In the edit walkthrough: highlight Save, then show the closing note. */
  walkthrough?: boolean;
}

export function PersonForm({
  mode,
  personId,
  initialName = "",
  initialResidence = "",
  initialNickname = "",
  initialBirthPlace = "",
  initialOwnWords = "",
  initialBirthDate = "",
  initialDeathDate = "",
  initialBodyMarkdown = "",
  walkthrough = false,
  otherPeople = [],
  existingRelations = [],
  pendingLinks = [],
  canEditLinks = false,
  canDelete = false,
}: PersonFormProps) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [residence, setResidence] = useState(initialResidence);
  const [nickname, setNickname] = useState(initialNickname);
  const [birthPlace, setBirthPlace] = useState(initialBirthPlace);
  const [ownWords, setOwnWords] = useState(initialOwnWords);
  const [birthDate, setBirthDate] = useState(initialBirthDate);
  const [deathDate, setDeathDate] = useState(initialDeathDate);
  const [bodyMarkdown, setBodyMarkdown] = useState(initialBodyMarkdown);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [removingRelationId, setRemovingRelationId] = useState<string | null>(null);

  const [linkMessage, setLinkMessage] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);

  const [relatedPersonId, setRelatedPersonId] = useState(otherPeople[0]?.id ?? "");
  const [relationType, setRelationType] = useState<RelationType>("PARENT_OF");
  const [relationDirection, setRelationDirection] = useState<"asParent" | "asChild">(
    "asParent",
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const url = mode === "create" ? "/api/people" : `/api/people/${personId}`;
    const method = mode === "create" ? "POST" : "PUT";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        residence,
        nickname,
        birthPlace,
        ownWords,
        birthDate: birthDate || null,
        deathDate: deathDate || null,
        bodyMarkdown,
      }),
    });

    setSubmitting(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong.");
      return;
    }

    const person = await res.json();
    router.push(`/people/${person.slug}${walkthrough ? "?tour=done" : ""}`);
    router.refresh();
  }

  async function showLinkResult(res: Response) {
    const data = await res.json().catch(() => ({}));
    setLinkError(res.ok ? null : (data.error ?? "Something went wrong."));
    setLinkMessage(
      res.ok && data.pending ? "Thanks. An admin will check this before it changes." : null,
    );
    if (res.ok) router.refresh();
  }

  async function handleAddRelation(e: React.FormEvent) {
    e.preventDefault();
    if (!personId || !relatedPersonId) return;

    const [personAId, personBId] =
      relationType === "SPOUSE_OF" || relationType === "EX_SPOUSE_OF"
        ? [personId, relatedPersonId]
        : relationDirection === "asParent"
          ? [personId, relatedPersonId] // this person is the parent
          : [relatedPersonId, personId]; // this person is the child

    const res = await fetch("/api/relationships", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ personAId, personBId, type: relationType }),
    });
    await showLinkResult(res);
  }

  async function handleRemoveRelation(relationId: string) {
    setRemovingRelationId(relationId);
    const res = await fetch(`/api/relationships?id=${relationId}`, {
      method: "DELETE",
    });
    setRemovingRelationId(null);
    await showLinkResult(res);
  }

  async function handleDeletePerson() {
    if (!personId) return;
    if (
      !window.confirm(
        `Delete ${name}? This removes their page and all recorded relationships. This can't be undone.`,
      )
    ) {
      return;
    }
    setDeleting(true);
    const res = await fetch(`/api/people/${personId}`, { method: "DELETE" });
    setDeleting(false);
    if (res.ok) {
      router.push("/people");
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Couldn't delete this person.");
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="name" className={labelClass}>
            Name
          </label>
          <input
            id="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${inputClass} mt-1`}
          />
        </div>
        <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="birthDate" className={labelClass}>
              Birth date
            </label>
            <input
              id="birthDate"
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className={`${inputClass} mt-1 min-w-0`}
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="deathDate" className={labelClass}>
              Death date
            </label>
            <input
              id="deathDate"
              type="date"
              value={deathDate}
              onChange={(e) => setDeathDate(e.target.value)}
              className={`${inputClass} mt-1 min-w-0`}
            />
          </div>
        </div>
        <div>
          <label htmlFor="nickname" className={labelClass}>
            Known as (what family calls them)
          </label>
          <input
            id="nickname"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            className={`${inputClass} mt-1`}
          />
        </div>
        <div>
          <label htmlFor="birthPlace" className={labelClass}>
            Birthplace
          </label>
          <input
            id="birthPlace"
            value={birthPlace}
            onChange={(e) => setBirthPlace(e.target.value)}
            className={`${inputClass} mt-1`}
          />
        </div>
        <div>
          <label htmlFor="residence" className={labelClass}>
            Residence
          </label>
          <input
            id="residence"
            value={residence}
            onChange={(e) => setResidence(e.target.value)}
            className={`${inputClass} mt-1`}
          />
        </div>
        <div>
          <label htmlFor="ownWords" className={labelClass}>
            In their own words (a favorite memory or story)
          </label>
          <textarea
            id="ownWords"
            rows={5}
            value={ownWords}
            onChange={(e) => setOwnWords(e.target.value)}
            className={`${inputClass} mt-1`}
          />
        </div>
        <div>
          <label htmlFor="bodyMarkdown" className={labelClass}>
            Page content (Markdown)
          </label>
          <textarea
            id="bodyMarkdown"
            rows={12}
            value={bodyMarkdown}
            onChange={(e) => setBodyMarkdown(e.target.value)}
            className={`${inputClass} mt-1 font-mono`}
          />
        </div>
        {error && <p className={errorTextClass}>{error}</p>}
        <button
          type="submit"
          disabled={submitting}
          className={`${buttonClass} self-start ${walkthrough ? "ring-4 ring-accent/40 ring-offset-2 ring-offset-background" : ""}`}
        >
          {submitting ? "Saving..." : "Save"}
        </button>
      </form>

      {mode === "edit" && existingRelations.length > 0 && (
        <div className="border-t border-border pt-6">
          <h3 className="text-sm font-semibold">Relations</h3>
          <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-card">
            {existingRelations.map((rel) => (
              <li
                key={rel.id}
                className="flex items-center justify-between px-4 py-2 text-sm"
              >
                <span>
                  {rel.label} <span className="font-medium">{rel.otherPersonName}</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveRelation(rel.id)}
                  disabled={removingRelationId === rel.id}
                  className="text-xs text-muted hover:text-red-500 disabled:opacity-50"
                >
                  {removingRelationId === rel.id
                    ? "Sending…"
                    : canEditLinks
                      ? "Remove"
                      : "Ask to remove"}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {mode === "edit" && otherPeople.length > 0 && (
        <form
          onSubmit={handleAddRelation}
          className="flex flex-wrap items-end gap-3 border-t border-border pt-6"
        >
          <div className="w-full">
            <h3 className="text-sm font-semibold">Add relation</h3>
            {!canEditLinks && (
              <p className="mt-1 text-sm text-muted">
                Family links decide who counts as family, so an admin checks
                changes to them first.
              </p>
            )}
          </div>
          <select
            value={relationType}
            onChange={(e) => setRelationType(e.target.value as RelationType)}
            className={inputClass}
          >
            <option value="PARENT_OF">Parent/child</option>
            <option value="SPOUSE_OF">Spouse</option>
            <option value="EX_SPOUSE_OF">Ex-spouse</option>
          </select>
          {relationType === "PARENT_OF" && (
            <select
              value={relationDirection}
              onChange={(e) => setRelationDirection(e.target.value as "asParent" | "asChild")}
              className={inputClass}
            >
              <option value="asParent">This person is the parent of...</option>
              <option value="asChild">This person is the child of...</option>
            </select>
          )}
          <select
            value={relatedPersonId}
            onChange={(e) => setRelatedPersonId(e.target.value)}
            className={inputClass}
          >
            {otherPeople.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button type="submit" className={secondaryButtonClass}>
            {canEditLinks ? "Add" : "Ask to add"}
          </button>
        </form>
      )}

      {mode === "edit" && (linkMessage || linkError || pendingLinks.length > 0) && (
        <div className="text-sm" aria-live="polite">
          {linkMessage && <p className="font-medium text-accent">{linkMessage}</p>}
          {linkError && <p className={errorTextClass}>{linkError}</p>}
          {pendingLinks.length > 0 && (
            <>
              <p className="mt-2 text-muted">Waiting for an admin:</p>
              <ul className="mt-1 list-disc pl-5">
                {pendingLinks.map((l) => (
                  <li key={l.id}>{l.text}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {mode === "edit" && canDelete && (
        <div className="border-t border-border pt-6">
          <button
            type="button"
            onClick={handleDeletePerson}
            disabled={deleting}
            className="text-sm text-red-500 hover:underline disabled:opacity-50"
          >
            {deleting ? "Deleting…" : "Delete this person"}
          </button>
        </div>
      )}
    </div>
  );
}
