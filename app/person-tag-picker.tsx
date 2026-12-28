"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { inputClass, secondaryButtonClass } from "@/lib/ui";

interface PersonSummary {
  id: string;
  name: string;
}

interface PersonTagPickerProps {
  tagEndpoint: string; // e.g. /api/media/<id>/tags or /api/pages/<slug>/tags
  excludeIds: string[]; // already-tagged people to omit from the picker
}

export function PersonTagPicker({ tagEndpoint, excludeIds }: PersonTagPickerProps) {
  const router = useRouter();
  const [people, setPeople] = useState<PersonSummary[]>([]);
  const [selected, setSelected] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/people")
      .then((res) => res.json())
      .then((data: PersonSummary[]) => setPeople(data))
      .catch(() => setPeople([]));
  }, []);

  const options = people.filter((p) => !excludeIds.includes(p.id));
  const effectiveSelected = options.some((p) => p.id === selected)
    ? selected
    : (options[0]?.id ?? "");

  if (options.length === 0) return null;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveSelected) return;
    setSubmitting(true);

    const res = await fetch(tagEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ personId: effectiveSelected }),
    });

    setSubmitting(false);
    if (res.ok) {
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleAdd} className="flex items-center gap-2">
      <select
        value={effectiveSelected}
        onChange={(e) => setSelected(e.target.value)}
        className={`${inputClass} py-1 text-xs text-foreground`}
      >
        {options.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <button
        type="submit"
        disabled={submitting}
        className={`${secondaryButtonClass} shrink-0 whitespace-nowrap px-2 py-1 text-xs text-foreground`}
      >
        + Tag
      </button>
    </form>
  );
}
