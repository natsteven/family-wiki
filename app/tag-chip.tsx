"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function TagChip({
  id,
  slug,
  name,
  tagEndpoint,
}: {
  id: string;
  slug: string;
  name: string;
  tagEndpoint: string;
}) {
  const router = useRouter();
  const [removing, setRemoving] = useState(false);

  async function handleRemove() {
    setRemoving(true);
    const res = await fetch(`${tagEndpoint}?personId=${id}`, {
      method: "DELETE",
    });
    setRemoving(false);
    if (res.ok) {
      router.refresh();
    }
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-background px-2 py-0.5 text-[11px] text-muted">
      <Link href={`/people/${slug}`} className="hover:text-accent">
        {name}
      </Link>
      <button
        type="button"
        onClick={handleRemove}
        disabled={removing}
        aria-label={`Remove tag for ${name}`}
        className="text-muted hover:text-red-500"
      >
        ×
      </button>
    </span>
  );
}
