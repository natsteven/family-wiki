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

interface PersonFormProps {
  mode: "create" | "edit";
  personId?: string;
  initialName?: string;
  initialResidence?: string;
  initialBirthDate?: string;
  initialDeathDate?: string;
  initialBodyMarkdown?: string;
  otherPeople?: PersonSummary[];
}

export function PersonForm({
  mode,
  personId,
  initialName = "",
  initialResidence = "",
  initialBirthDate = "",
  initialDeathDate = "",
  initialBodyMarkdown = "",
  otherPeople = [],
}: PersonFormProps) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [residence, setResidence] = useState(initialResidence);
  const [birthDate, setBirthDate] = useState(initialBirthDate);
  const [deathDate, setDeathDate] = useState(initialDeathDate);
  const [bodyMarkdown, setBodyMarkdown] = useState(initialBodyMarkdown);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [relatedPersonId, setRelatedPersonId] = useState(otherPeople[0]?.id ?? "");
  const [relationType, setRelationType] = useState<"PARENT_OF" | "SPOUSE_OF">(
    "PARENT_OF",
  );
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
    router.push(`/people/${person.slug}`);
    router.refresh();
  }

  async function handleAddRelation(e: React.FormEvent) {
    e.preventDefault();
    if (!personId || !relatedPersonId) return;

    const [personAId, personBId] =
      relationType === "SPOUSE_OF"
        ? [personId, relatedPersonId]
        : relationDirection === "asParent"
          ? [personId, relatedPersonId] // this person is the parent
          : [relatedPersonId, personId]; // this person is the child

    const res = await fetch("/api/relationships", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ personAId, personBId, type: relationType }),
    });

    if (res.ok) {
      router.refresh();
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
        <div className="flex gap-4">
          <div>
            <label htmlFor="birthDate" className={labelClass}>
              Birth date
            </label>
            <input
              id="birthDate"
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className={`${inputClass} mt-1`}
            />
          </div>
          <div>
            <label htmlFor="deathDate" className={labelClass}>
              Death date
            </label>
            <input
              id="deathDate"
              type="date"
              value={deathDate}
              onChange={(e) => setDeathDate(e.target.value)}
              className={`${inputClass} mt-1`}
            />
          </div>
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
        <button type="submit" disabled={submitting} className={`${buttonClass} self-start`}>
          {submitting ? "Saving..." : "Save"}
        </button>
      </form>

      {mode === "edit" && otherPeople.length > 0 && (
        <form
          onSubmit={handleAddRelation}
          className="flex flex-wrap items-end gap-3 border-t border-border pt-6"
        >
          <div className="w-full">
            <h3 className="text-sm font-semibold">Add relation</h3>
          </div>
          <select
            value={relationType}
            onChange={(e) => setRelationType(e.target.value as "PARENT_OF" | "SPOUSE_OF")}
            className={inputClass}
          >
            <option value="PARENT_OF">Parent/child</option>
            <option value="SPOUSE_OF">Spouse</option>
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
            Add
          </button>
        </form>
      )}
    </div>
  );
}
