"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";

export function Nav() {
  const { data: session } = useSession();

  return (
    <nav
      style={{
        display: "flex",
        gap: 16,
        alignItems: "center",
        padding: "12px 20px",
        borderBottom: "1px solid #ddd",
      }}
    >
      <Link href="/">Home</Link>
      <Link href="/pages">Pages</Link>
      <Link href="/people">Family Tree</Link>
      <Link href="/gallery">Gallery</Link>
      <span style={{ marginLeft: "auto" }}>
        {session?.user ? (
          <>
            {session.user.name}{" "}
            <button onClick={() => signOut({ callbackUrl: "/" })}>
              Sign out
            </button>
          </>
        ) : (
          <Link href="/login">Sign in</Link>
        )}
      </span>
    </nav>
  );
}
