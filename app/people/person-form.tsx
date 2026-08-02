"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface PersonSummary {
  id: string;
  name: string;
}

interface PersonFormProps {
  mode: "create" | "edit";
  personId?: string;
  initialName?: string;
  initialBio?: string;
  initialBirthDate?: string;
  initialDeathDate?: string;
  otherPeople?: PersonSummary[];
}

export function PersonForm({
  mode,
  personId,
  initialName = "",
  initialBio = "",
  initialBirthDate = "",
  initialDeathDate = "",
  otherPeople = [],
}: PersonFormProps) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [bio, setBio] = useState(initialBio);
  const [birthDate, setBirthDate] = useState(initialBirthDate);
  const [deathDate, setDeathDate] = useState(initialDeathDate);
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
        bio,
        birthDate: birthDate || null,
        deathDate: deathDate || null,
      }),
    });

    setSubmitting(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong.");
      return;
    }

    const person = await res.json();
    router.push(`/people/${person.id}`);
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
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div>
          <label htmlFor="name">Name</label>
          <br />
          <input
            id="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ width: "100%" }}
          />
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <div>
            <label htmlFor="birthDate">Birth date</label>
            <br />
            <input
              id="birthDate"
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="deathDate">Death date</label>
            <br />
            <input
              id="deathDate"
              type="date"
              value={deathDate}
              onChange={(e) => setDeathDate(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label htmlFor="bio">Bio</label>
          <br />
          <textarea
            id="bio"
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            style={{ width: "100%" }}
          />
        </div>
        {error && <p style={{ color: "crimson" }}>{error}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? "Saving..." : "Save"}
        </button>
      </form>

      {mode === "edit" && otherPeople.length > 0 && (
        <form onSubmit={handleAddRelation} style={{ borderTop: "1px solid #ddd", paddingTop: 16 }}>
          <h3>Add relation</h3>
          <select
            value={relationType}
            onChange={(e) => setRelationType(e.target.value as "PARENT_OF" | "SPOUSE_OF")}
          >
            <option value="PARENT_OF">Parent/child</option>
            <option value="SPOUSE_OF">Spouse</option>
          </select>
          {relationType === "PARENT_OF" && (
            <select
              value={relationDirection}
              onChange={(e) => setRelationDirection(e.target.value as "asParent" | "asChild")}
            >
              <option value="asParent">This person is the parent of...</option>
              <option value="asChild">This person is the child of...</option>
            </select>
          )}
          <select
            value={relatedPersonId}
            onChange={(e) => setRelatedPersonId(e.target.value)}
          >
            {otherPeople.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button type="submit">Add</button>
        </form>
      )}
    </div>
  );
}
