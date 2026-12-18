"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { buttonClass, errorTextClass, inputClass, secondaryButtonClass } from "@/lib/ui";

type Category = "BUG" | "FEATURE_REQUEST" | "GENERAL";

const OPTIONS: { value: Category; label: string; hint: string }[] = [
  { value: "GENERAL", label: "A question or message", hint: "Ask anything, or tell us something about a page" },
  { value: "BUG", label: "Something isn't working", hint: "A page looks wrong, a button doesn't work" },
  { value: "FEATURE_REQUEST", label: "An idea for the site", hint: "Something you'd like it to do" },
];

/** Open the help dialog from anywhere: window.dispatchEvent(new CustomEvent(OPEN_FEEDBACK_EVENT, { detail: { category, message } })) */
export const OPEN_FEEDBACK_EVENT = "open-feedback";

// The "Ask a question / report a concern" button, shown on every page for
// signed-in users. Submissions are stored in-app (POST /api/feedback).
export function FeedbackButton() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<Category>("GENERAL");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    function onOpen(e: Event) {
      const detail = (e as CustomEvent<{ category?: Category; message?: string }>).detail ?? {};
      if (detail.category) setCategory(detail.category);
      if (detail.message) setMessage(detail.message);
      setSent(false);
      setError(null);
      setOpen(true);
    }
    window.addEventListener(OPEN_FEEDBACK_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_FEEDBACK_EVENT, onOpen);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  if (!session?.user) return null;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError(null);
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, message, pagePath: pathname }),
    });
    setSending(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Couldn't send that. Please try again.");
      return;
    }
    setSent(true);
    setMessage("");
    setCategory("GENERAL");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSent(false);
          setError(null);
          setOpen(true);
        }}
        aria-label="Ask a question or report a concern"
        className="fixed bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+0.75rem)] right-4 z-20 rounded-full border border-border bg-card px-4 py-3 text-sm font-medium shadow-md transition-colors hover:bg-background md:bottom-4"
      >
        <span className="md:hidden">Ask a question</span>
        <span className="hidden md:inline">Ask a question / report a concern</span>
      </button>

      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg border border-border bg-card p-0 text-foreground backdrop:bg-black/40"
      >
        {sent ? (
          <div className="flex flex-col gap-4 p-6">
            <h2 className="text-lg font-semibold">Thanks, we got it.</h2>
            <p className="text-[15px]">Your message has been saved. Nat will see it.</p>
            <button type="button" className={`${buttonClass} h-12`} onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={send} className="flex flex-col gap-4 p-6">
            <h2 className="text-lg font-semibold">Ask a question or report a concern</h2>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium">What is it about?</legend>
              {OPTIONS.map((o) => (
                <label
                  key={o.value}
                  className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2 ${
                    category === o.value ? "border-accent" : "border-border"
                  }`}
                >
                  <input
                    type="radio"
                    name="category"
                    value={o.value}
                    checked={category === o.value}
                    onChange={() => setCategory(o.value)}
                    className="mt-1"
                  />
                  <span>
                    <span className="block text-[15px] font-medium">{o.label}</span>
                    <span className="block text-sm text-muted">{o.hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div>
              <label htmlFor="feedback-message" className="text-sm font-medium">
                Your message
              </label>
              <textarea
                id="feedback-message"
                required
                rows={5}
                maxLength={5000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className={`${inputClass} mt-1 text-[15px]`}
              />
            </div>
            {error && <p className={errorTextClass}>{error}</p>}
            <div className="flex gap-3">
              <button type="submit" disabled={sending} className={`${buttonClass} h-12 flex-1`}>
                {sending ? "Sending…" : "Send"}
              </button>
              <button type="button" onClick={() => setOpen(false)} className={`${secondaryButtonClass} h-12`}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
