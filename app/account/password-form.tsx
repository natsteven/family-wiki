"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { inputClass, labelClass, buttonClass, errorTextClass } from "@/lib/ui";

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
    const res = await fetch("/api/account/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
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
        <input
          id="current"
          type="password"
          required
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className={`${inputClass} mt-1`}
        />
      </div>
      <div>
        <label htmlFor="new" className={labelClass}>
          New password
        </label>
        <input
          id="new"
          type="password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className={`${inputClass} mt-1`}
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
        <input
          id="confirm"
          type="password"
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={`${inputClass} mt-1`}
        />
      </div>
      {error && <p className={errorTextClass}>{error}</p>}
      <button type="submit" disabled={submitting} className={buttonClass}>
        {submitting ? "Saving..." : "Change password"}
      </button>
    </form>
  );
}
