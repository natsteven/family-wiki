"use client";

import { signOut } from "next-auth/react";
import { secondaryButtonClass } from "@/lib/ui";

// The header hides "Sign out" on phones to keep it on one line, so the
// account page always offers it.
export function SignOutButton() {
  return (
    <button
      type="button"
      onClick={() => signOut({ callbackUrl: "/login" })}
      className={secondaryButtonClass}
    >
      Sign out
    </button>
  );
}
