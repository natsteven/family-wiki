"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";

type IconName = "home" | "tree" | "pages" | "gallery" | "albums";

const navLinks: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/people", label: "Family tree", icon: "tree" },
  { href: "/pages", label: "Pages", icon: "pages" },
  { href: "/gallery", label: "Gallery", icon: "gallery" },
  { href: "/albums", label: "Albums", icon: "albums" },
];

const headerLinkClass =
  "rounded-full px-2 py-1.5 text-sm text-muted transition-colors hover:text-foreground aria-[current=page]:text-accent sm:px-3";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function Nav() {
  const { data: session } = useSession();
  const pathname = usePathname();

  const account = session?.user ? (
    <button
      onClick={() => signOut({ callbackUrl: "/" })}
      // Hidden on phones to keep the header on one line; /account has it.
      className="hidden rounded-full px-3 py-1.5 text-sm text-muted transition-colors hover:bg-card hover:text-foreground md:inline-block"
      title={`Signed in as ${session.user.name}`}
    >
      Sign out
    </button>
  ) : (
    <Link
      href="/login"
      className="rounded-full bg-accent px-3.5 py-1.5 text-sm font-medium text-accent-foreground"
    >
      Sign in
    </Link>
  );

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-8 px-4 sm:px-8">
          <Link
            href="/"
            className="shrink-0 whitespace-nowrap font-serif text-xl font-medium tracking-tight"
          >
            Family Wiki
          </Link>
          <nav className="hidden items-center gap-1 text-sm md:flex">
            {navLinks.slice(1).map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(pathname, link.href) ? "page" : undefined}
                className="rounded-full px-3 py-1.5 text-muted transition-colors hover:text-foreground aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
            {session?.user && (
              <>
                {session.user.role === "ADMIN" && (
                  <Link
                    href="/admin/accounts"
                    aria-current={isActive(pathname, "/admin") ? "page" : undefined}
                    className={headerLinkClass}
                  >
                    Admin
                  </Link>
                )}
                {session.user.personSlug && (
                  <Link
                    href={`/people/${session.user.personSlug}`}
                    aria-current={
                      pathname === `/people/${session.user.personSlug}` ? "page" : undefined
                    }
                    className={headerLinkClass}
                  >
                    My page
                  </Link>
                )}
                <Link
                  href="/account"
                  aria-current={isActive(pathname, "/account") ? "page" : undefined}
                  className={headerLinkClass}
                  title="Account settings"
                >
                  <span className="hidden sm:inline">{session.user.name}</span>
                  <span className="sm:hidden">Account</span>
                </Link>
              </>
            )}
            {account}
          </div>
        </div>
      </header>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="grid h-[var(--tabbar-h)] grid-cols-5">
          {navLinks.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                    active ? "text-accent" : "text-muted"
                  }`}
                >
                  <NavIcon name={link.icon} />
                  {link.label === "Family tree" ? "Tree" : link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

function NavIcon({ name }: { name: IconName }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "home":
      return (
        <svg {...common}>
          <path d="M4 10.5 12 4l8 6.5V20H4z" />
          <path d="M10 20v-5h4v5" />
        </svg>
      );
    case "tree":
      return (
        <svg {...common}>
          <circle cx="12" cy="5" r="2" />
          <circle cx="6" cy="19" r="2" />
          <circle cx="18" cy="19" r="2" />
          <path d="M12 7v5M6 17v-2.5h12V17M12 12v2.5" />
        </svg>
      );
    case "pages":
      return (
        <svg {...common}>
          <path d="M6 3h9l3 3v15H6z" />
          <path d="M9 10h6M9 14h6M9 18h4" />
        </svg>
      );
    case "gallery":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="14" rx="1.5" />
          <circle cx="9" cy="10" r="1.6" />
          <path d="m4 18 5-4.5 3.5 3 3-2.5L20 18" />
        </svg>
      );
    case "albums":
      return (
        <svg {...common}>
          <rect x="6" y="3" width="13" height="15" rx="1" />
          <path d="M4 7v13a1 1 0 0 0 1 1h12" />
        </svg>
      );
  }
}
