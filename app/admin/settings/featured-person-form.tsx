"use client";

import { useState } from "react";
import { buttonClass, errorTextClass, inputClass } from "@/lib/ui";

export function FeaturedPersonForm({
  people,
  initial,
}: {
  people: { id: string; name: string }[];
  initial: string;
}) {
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setStatus(null);
        setError(null);
        const res = await fetch("/api/admin/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ featuredPersonId: value || null }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error ?? "Couldn't save.");
          return;
        }
        setStatus("Saved.");
      }}
    >
      <select
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className={inputClass}
        aria-label="Example page"
      >
        <option value="">None</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <button type="submit" className={buttonClass}>
        Save
      </button>
      {status && <span className="self-center text-sm text-muted">{status}</span>}
      {error && <span className={`${errorTextClass} self-center`}>{error}</span>}
    </form>
  );
}
