"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

export function OnboardingBannerView({
  remaining,
  resumeStep,
}: {
  remaining: number;
  resumeStep: string | undefined;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (pathname.startsWith("/welcome") || pathname.startsWith("/claim")) return null;

  async function post(action: "finish" | "hide-banner") {
    setBusy(true);
    await fetch("/api/welcome/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="border-b border-border bg-card px-4 py-3 sm:px-8">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 text-[15px]">
        <span>
          {remaining === 1
            ? "You have 1 more welcome question to answer."
            : `You have ${remaining} more welcome questions to answer.`}
        </span>
        <Link
          href={`/welcome/${resumeStep ?? "nickname"}`}
          className="font-medium text-accent hover:underline"
        >
          Continue
        </Link>
        <button
          type="button"
          disabled={busy}
          onClick={() => post("finish")}
          className="text-muted hover:underline"
        >
          I&apos;m finished
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => post("hide-banner")}
          aria-label="Hide this reminder for 30 days"
          className="ml-auto px-2 text-lg text-muted hover:text-foreground"
        >
          ×
        </button>
      </div>
    </div>
  );
}
