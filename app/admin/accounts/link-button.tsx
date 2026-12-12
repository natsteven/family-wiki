"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { secondaryButtonClass, errorTextClass, inputClass } from "@/lib/ui";

export function LinkButton({ userId, label }: { userId: string; label: string }) {
  const router = useRouter();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function makeLink() {
    setBusy(true);
    setError(null);
    setCopied(false);
    const res = await fetch(`/api/admin/users/${userId}/link`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Couldn't make a link.");
      return;
    }
    setUrl(`${window.location.origin}${data.path}`);
    router.refresh();
  }

  async function copy() {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={makeLink} disabled={busy} className={secondaryButtonClass}>
        {busy ? "Making…" : url ? "Make a new link" : label}
      </button>
      {url && (
        <div className="flex gap-2">
          <input readOnly value={url} className={`${inputClass} min-w-64 font-mono text-xs`} onFocus={(e) => e.target.select()} />
          <button type="button" onClick={copy} className={secondaryButtonClass}>
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
      {error && <p className={errorTextClass}>{error}</p>}
    </div>
  );
}
