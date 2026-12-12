"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { OPEN_FEEDBACK_EVENT } from "@/app/feedback-button";

export const bigButtonClass =
  "inline-flex min-h-12 w-full items-center justify-center rounded-md bg-accent px-6 py-3 text-lg font-medium text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50 sm:w-auto";

/** The quiet "Skip for now" link: marks the tour dismissed, goes to their page. */
export function SkipForNow({ myPage }: { myPage: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/welcome/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "dismiss" }),
        });
        router.push(myPage);
        router.refresh();
      }}
      className="min-h-12 px-2 text-base text-muted underline-offset-4 hover:underline"
    >
      Skip for now
    </button>
  );
}

export function NextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={bigButtonClass}>
      {children}
    </Link>
  );
}

/** "Something's not right?" opens the help dialog with a note prefilled. */
export function ReportProblemLink({ pageName }: { pageName: string }) {
  return (
    <button
      type="button"
      onClick={() =>
        window.dispatchEvent(
          new CustomEvent(OPEN_FEEDBACK_EVENT, {
            detail: { category: "GENERAL", message: `Something on ${pageName}'s page isn't right: ` },
          }),
        )
      }
      className="text-base text-accent underline-offset-4 hover:underline"
    >
      Something&apos;s not right? Let us know.
    </button>
  );
}

/** Last screen's button: finishes if all answered (server decides) and goes to their page. */
export function FinishTourButton({ myPage }: { myPage: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={bigButtonClass}
      onClick={() => {
        router.push(myPage);
        router.refresh();
      }}
    >
      Take me to my page
    </button>
  );
}
