"use client";

import { useState, Suspense } from "react";
import { useHydrated } from "@/app/use-hydrated";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { inputClass, labelClass, textLinkClass, buttonClass, errorTextClass } from "@/lib/ui";
import { PasswordInput } from "@/app/password-input";

// Only follow same-site paths after login. "//evil.com" and "/\evil.com"
// are treated by browsers as other origins, so reject those too.
function safeCallbackUrl(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return "/";
  }
  return raw;
}

function LoginForm() {
  const searchParams = useSearchParams();
  const callbackUrl = safeCallbackUrl(searchParams.get("callbackUrl"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // False until this page's JavaScript is running. Without it the form can't
  // sign anyone in, so the button says so instead of silently doing nothing.
  const ready = useHydrated();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    let result: Awaited<ReturnType<typeof signIn>> | undefined;
    try {
      result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
    } catch {
      setSubmitting(false);
      setError("Couldn't reach the server. Check your connection and try again.");
      return;
    }

    setSubmitting(false);

    if (result?.error) {
      setError("Invalid email or password.");
      return;
    }

    // A full page load, so the new session is used everywhere at once.
    // (router.push + router.refresh left people sitting on /login.)
    window.location.assign(callbackUrl);
  }

  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16 sm:px-0">
      <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">Sign in</h1>
      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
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
        <div>
          <label htmlFor="password" className={labelClass}>
            Password
          </label>
          <PasswordInput
            id="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && <p className={errorTextClass}>{error}</p>}
        <button type="submit" disabled={submitting || !ready} className={buttonClass}>
          {!ready ? "Loading…" : submitting ? "Signing in..." : "Sign in"}
        </button>
        <p className="text-sm">
          <Link href="/forgot-password" className={textLinkClass}>
            Forgot password?
          </Link>
        </p>
      </form>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
