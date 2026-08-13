"use client";

import { useEffect, useState } from "react";
import { cardClass, inputClass, secondaryButtonClass } from "@/lib/ui";

interface PersonSummary {
  id: string;
  name: string;
}

export interface DetectedFaceSummary {
  id: string;
  thumbnailPath: string | null;
  suggestion: { personId: string; personName: string; confidence: number } | null;
}

export function FaceReviewCard({ face }: { face: DetectedFaceSummary }) {
  const [people, setPeople] = useState<PersonSummary[]>([]);
  const [resolution, setResolution] = useState<
    "pending" | "confirmed" | "rejected"
  >("pending");
  const [selected, setSelected] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/people")
      .then((res) => res.json())
      .then((data: PersonSummary[]) => setPeople(data))
      .catch(() => setPeople([]));
  }, []);

  async function confirm(personId: string) {
    setSubmitting(true);
    const res = await fetch(`/api/faces/${face.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ personId }),
    });
    setSubmitting(false);
    if (res.ok) setResolution("confirmed");
  }

  async function reject() {
    setSubmitting(true);
    const res = await fetch(`/api/faces/${face.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "REJECTED" }),
    });
    setSubmitting(false);
    if (res.ok) setResolution("rejected");
  }

  return (
    <div className={`${cardClass} flex items-center gap-3`}>
      {face.thumbnailPath && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/faces/${face.id}/thumbnail`}
          alt="Detected face"
          className="h-16 w-16 rounded-md object-cover"
        />
      )}

      <div className="flex flex-1 flex-col gap-2">
        {resolution === "confirmed" && (
          <p className="text-sm text-muted">Tagged.</p>
        )}
        {resolution === "rejected" && (
          <p className="text-sm text-muted">Dismissed.</p>
        )}

        {resolution === "pending" && face.suggestion && (
          <div className="flex items-center gap-2">
            <p className="text-sm">
              Is this <span className="font-medium">{face.suggestion.personName}</span>?{" "}
              <span className="text-xs text-muted">
                ({Math.round(face.suggestion.confidence * 100)}% match)
              </span>
            </p>
            <button
              type="button"
              disabled={submitting}
              onClick={() => confirm(face.suggestion!.personId)}
              className={`${secondaryButtonClass} px-2 py-1 text-xs`}
            >
              Yes
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={reject}
              className={`${secondaryButtonClass} px-2 py-1 text-xs`}
            >
              No
            </button>
          </div>
        )}

        {resolution === "pending" && !face.suggestion && (
          <div className="flex items-center gap-2">
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className={`${inputClass} py-1 text-xs`}
            >
              <option value="">Who is this?</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={submitting || !selected}
              onClick={() => confirm(selected)}
              className={`${secondaryButtonClass} px-2 py-1 text-xs`}
            >
              Tag
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={reject}
              className={`${secondaryButtonClass} px-2 py-1 text-xs`}
            >
              Not a person
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
