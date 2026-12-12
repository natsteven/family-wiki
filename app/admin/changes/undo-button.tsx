"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { secondaryButtonClass } from "@/lib/ui";

export function UndoButton({ editId }: { editId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        className={`${secondaryButtonClass} px-3 py-1`}
        onClick={async () => {
          if (!window.confirm("Put this field back to how it was before this change?")) return;
          setBusy(true);
          setError(null);
          const res = await fetch(`/api/admin/person-edits/${editId}/undo`, { method: "POST" });
          setBusy(false);
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            setError(data.error ?? "Couldn't undo.");
            return;
          }
          router.refresh();
        }}
      >
        Undo
      </button>
      {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
