"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function StatusSelect({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [busy, setBusy] = useState(false);

  return (
    <select
      value={value}
      disabled={busy}
      aria-label="Status"
      onChange={async (e) => {
        const next = e.target.value;
        setBusy(true);
        const res = await fetch(`/api/admin/feedback/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: next }),
        });
        setBusy(false);
        if (res.ok) {
          setValue(next);
          router.refresh();
        }
      }}
      className="rounded-md border border-border bg-background px-2 py-1 text-sm"
    >
      <option value="NEW">New</option>
      <option value="ROUTED">Routed</option>
      <option value="CLOSED">Closed</option>
    </select>
  );
}
