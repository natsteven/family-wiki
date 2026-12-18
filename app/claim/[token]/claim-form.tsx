"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { inputClass, labelClass, buttonClass, errorTextClass } from "@/lib/ui";
import { PasswordInput } from "@/app/password-input";

const MIN_PASSWORD_LENGTH = 10;

export function ClaimForm({
  token,
  isInvite,
  initialEmail,
}: {
  token: string;
  isInvite: boolean;
  initialEmail: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }

    setSubmitting(true);
    let res: Response;
    try {
      res = await fetch("/api/account/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, email: isInvite ? email : undefined, password }),
      });
    } catch {
      setSubmitting(false);
      setError("Couldn't reach the server. Check your connection and try again.");
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setSubmitting(false);
      setError(data.error ?? "Something went wrong.");
      return;
    }

    // Sign straight in with the new credentials.
    const result = await signIn("credentials", {
      email: data.email,
      password,
      redirect: false,
    });
    setSubmitting(false);
    if (result?.error) {
      router.push("/login");
      return;
    }
    // New members go through the welcome flow; resets go home.
    router.push(isInvite ? "/welcome" : "/");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {isInvite && (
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
      )}
      <div>
        <label htmlFor="password" className={labelClass}>
          Password
        </label>
        <PasswordInput
          id="password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p className="mt-1 text-xs text-muted">
          At least {MIN_PASSWORD_LENGTH} characters.
        </p>
      </div>
      <div>
        <label htmlFor="confirm" className={labelClass}>
          Confirm password
        </label>
        <PasswordInput
          id="confirm"
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </div>
      {error && <p className={errorTextClass}>{error}</p>}
      <button type="submit" disabled={submitting} className={buttonClass}>
        {submitting ? "Saving..." : isInvite ? "Create my login" : "Set password"}
      </button>
    </form>
  );
}
