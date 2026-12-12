"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";

const navLinks = [
  { href: "/pages", label: "Pages" },
  { href: "/people", label: "Family Tree" },
  { href: "/gallery", label: "Gallery" },
  { href: "/albums", label: "Albums" },
];

export function Nav() {
  const { data: session } = useSession();

  return (
    <nav className="sticky top-0 z-10 flex items-center gap-6 border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:px-8">
      <Link href="/" className="text-sm font-semibold tracking-tight">
        Family Wiki
      </Link>
      <div className="flex items-center gap-4 text-sm text-muted">
        {navLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="transition-colors hover:text-foreground"
          >
            {link.label}
          </Link>
        ))}
      </div>
      <div className="ml-auto flex items-center gap-3 text-sm">
        {session?.user ? (
          <>
            {session.user.role === "ADMIN" && (
              <Link href="/admin/accounts" className="text-muted transition-colors hover:text-foreground">
                Admin
              </Link>
            )}
            {session.user.personSlug && (
              <Link
                href={`/people/${session.user.personSlug}`}
                className="text-muted transition-colors hover:text-foreground"
              >
                My page
              </Link>
            )}
            <Link href="/account" className="text-muted transition-colors hover:text-foreground">
              {session.user.name}
            </Link>
            <button
              onClick={() => signOut({ callbackUrl: "/" })}
              className="rounded-md border border-border px-3 py-1 text-sm transition-colors hover:bg-card"
            >
              Sign out
            </button>
          </>
        ) : (
          <Link
            href="/login"
            className="rounded-md border border-border px-3 py-1 transition-colors hover:bg-card"
          >
            Sign in
          </Link>
        )}
      </div>
    </nav>
  );
}
