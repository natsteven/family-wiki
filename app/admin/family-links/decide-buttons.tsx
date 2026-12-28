"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass, errorTextClass, secondaryButtonClass } from "@/lib/ui";

export function DecideButtons({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(approve: boolean) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/admin/family-links/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approve }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const data = await res?.json().catch(() => ({}));
      setError(data?.error ?? "Something went wrong.");
      return;
    }
    router.refresh();
  }

  return (
    <div>
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={() => decide(true)} className={buttonClass}>
          Approve
        </button>
        <button type="button" disabled={busy} onClick={() => decide(false)} className={secondaryButtonClass}>
          Decline
        </button>
      </div>
      {error && <p className={`${errorTextClass} mt-2`}>{error}</p>}
    </div>
  );
}
