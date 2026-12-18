"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { labelClass, buttonClass, errorTextClass } from "@/lib/ui";
import { PasswordInput } from "@/app/password-input";

const MIN_PASSWORD_LENGTH = 10;

export function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirm) {
      setError("New passwords don't match.");
      return;
    }

    setSubmitting(true);
    let res: Response;
    try {
      res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
    } catch {
      setSubmitting(false);
      setError("Couldn't reach the server. Check your connection and try again.");
      return;
    }
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setSubmitting(false);
      setError(data.error ?? "Couldn't change your password.");
      return;
    }

    // Changing the password signs out every session, this one included.
    await signOut({ callbackUrl: "/login" });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="current" className={labelClass}>
          Current password
        </label>
        <PasswordInput
          id="current"
          required
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
      </div>
      <div>
        <label htmlFor="new" className={labelClass}>
          New password
        </label>
        <PasswordInput
          id="new"
          required
          minLength={MIN_PASSWORD_LENGTH}
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <p className="mt-1 text-xs text-muted">
          At least {MIN_PASSWORD_LENGTH} characters. You&apos;ll be signed out
          everywhere and asked to sign in again.
        </p>
      </div>
      <div>
        <label htmlFor="confirm" className={labelClass}>
          Confirm new password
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
        {submitting ? "Saving..." : "Change password"}
      </button>
    </form>
  );
}
