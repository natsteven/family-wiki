import Link from "next/link";

const TABS = [
  { href: "/admin/accounts", label: "Accounts" },
  { href: "/admin/feedback", label: "Questions & reports" },
  { href: "/admin/family-links", label: "Family links" },
  { href: "/admin/changes", label: "Page changes" },
];

export function AdminTabs({ current }: { current: string }) {
  return (
    <nav className="mb-6 flex flex-wrap gap-2 border-b border-border pb-3 text-sm">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={`rounded-md px-3 py-1.5 ${
            t.href === current ? "bg-card font-medium" : "text-muted hover:text-foreground"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
