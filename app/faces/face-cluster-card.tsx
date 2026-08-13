"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  buttonClass,
  cardClass,
  inputClass,
  secondaryButtonClass,
} from "@/lib/ui";

interface PersonSummary {
  id: string;
  name: string;
}

interface FaceSummary {
  id: string;
  thumbnailPath: string | null;
}

interface FaceClusterCardProps {
  clusterId: string;
  faces: FaceSummary[];
  otherClusterIds: string[];
}

export function FaceClusterCard({
  clusterId,
  faces,
  otherClusterIds,
}: FaceClusterCardProps) {
  const router = useRouter();
  const [people, setPeople] = useState<PersonSummary[]>([]);
  const [selectedPersonId, setSelectedPersonId] = useState("");
  const [newPersonName, setNewPersonName] = useState("");
  const [mergeTarget, setMergeTarget] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/people")
      .then((res) => res.json())
      .then((data: PersonSummary[]) => setPeople(data))
      .catch(() => setPeople([]));
  }, []);

  async function assign(body: Record<string, string>) {
    setSubmitting(true);
    const res = await fetch(`/api/face-clusters/${clusterId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSubmitting(false);
    if (res.ok) router.refresh();
  }

  async function removeFace(faceId: string) {
    setSubmitting(true);
    const res = await fetch(`/api/face-clusters/${clusterId}/faces/${faceId}`, {
      method: "DELETE",
    });
    setSubmitting(false);
    if (res.ok) router.refresh();
  }

  async function merge() {
    if (!mergeTarget) return;
    setSubmitting(true);
    const res = await fetch("/api/face-clusters/merge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clusterAId: mergeTarget, clusterBId: clusterId }),
    });
    setSubmitting(false);
    if (res.ok) router.refresh();
  }

  return (
    <div className={cardClass}>
      <div className="flex flex-wrap gap-2">
        {faces.map((face) => (
          <div key={face.id} className="relative">
            {face.thumbnailPath && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/faces/${face.id}/thumbnail`}
                alt="Detected face"
                className="h-16 w-16 rounded-md object-cover"
              />
            )}
            <button
              type="button"
              disabled={submitting || faces.length <= 1}
              onClick={() => removeFace(face.id)}
              aria-label="Remove from cluster"
              className="absolute -right-1 -top-1 rounded-full bg-background px-1 text-xs text-muted hover:text-red-500"
            >
              ×
            </button>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select
          value={selectedPersonId}
          onChange={(e) => setSelectedPersonId(e.target.value)}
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
          disabled={submitting || !selectedPersonId}
          onClick={() => assign({ personId: selectedPersonId })}
          className={`${buttonClass} px-2 py-1 text-xs`}
        >
          Assign
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input
          type="text"
          placeholder="New person's name"
          value={newPersonName}
          onChange={(e) => setNewPersonName(e.target.value)}
          className={`${inputClass} py-1 text-xs`}
        />
        <button
          type="button"
          disabled={submitting || !newPersonName.trim()}
          onClick={() => assign({ newPersonName: newPersonName.trim() })}
          className={`${secondaryButtonClass} px-2 py-1 text-xs`}
        >
          + New person
        </button>
      </div>

      {otherClusterIds.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select
            value={mergeTarget}
            onChange={(e) => setMergeTarget(e.target.value)}
            className={`${inputClass} py-1 text-xs`}
          >
            <option value="">Merge into...</option>
            {otherClusterIds.map((id) => (
              <option key={id} value={id}>
                Cluster {id.slice(0, 8)}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={submitting || !mergeTarget}
            onClick={merge}
            className={`${secondaryButtonClass} px-2 py-1 text-xs`}
          >
            Merge
          </button>
        </div>
      )}
    </div>
  );
}
