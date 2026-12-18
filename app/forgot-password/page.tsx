"use client";

import { useState } from "react";
import { useHydrated } from "@/app/use-hydrated";
import Link from "next/link";
import {
  inputClass,
  labelClass,
  buttonClass,
  errorTextClass,
  textLinkClass,
} from "@/lib/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const ready = useHydrated();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    let res: Response;
    try {
      res = await fetch("/api/account/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
    } catch {
      setSubmitting(false);
      setError("Couldn't reach the server. Check your connection and try again.");
      return;
    }
    const data = await res.json().catch(() => ({}));
    setSubmitting(false);
    if (!res.ok) {
      setError(data.error ?? "Something went wrong. Try again.");
      return;
    }
    setSent(true);
  }

  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16 sm:px-0">
      <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">
        Forgot password
      </h1>
      {sent ? (
        <div className="mt-6 space-y-4 text-[15px] leading-7">
          <p>
            Thanks. If <strong>{email}</strong> has an account here, the wiki&apos;s
            admin has been told, and will send you a link to set a new password.
          </p>
          <p className="text-sm text-muted">
            The link comes from a person, not an automatic email, so it may take a
            little while.
          </p>
          <p>
            <Link href="/login" className={textLinkClass}>
              Back to sign in
            </Link>
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <p className="text-sm text-muted">
            Enter the email you sign in with. We&apos;ll let the wiki&apos;s admin
            know, and they&apos;ll send you a link to set a new password.
          </p>
          <div>
            <label htmlFor="email" className={labelClass}>
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${inputClass} mt-1`}
            />
          </div>
          {error && <p className={errorTextClass}>{error}</p>}
          <button type="submit" disabled={submitting || !ready} className={buttonClass}>
            {!ready ? "Loading…" : submitting ? "Sending..." : "Ask for a reset link"}
          </button>
          <p className="text-sm">
            <Link href="/login" className={textLinkClass}>
              Back to sign in
            </Link>
          </p>
        </form>
      )}
    </main>
  );
}
