"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { inputClass } from "@/lib/ui";

export interface PageListItem {
  id: string;
  slug: string;
  title: string;
  href: string;
  authorName: string;
  isSelfAuthored: boolean;
}

function surnameOf(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : parts[0];
}

export function PagesBrowser({ pages }: { pages: PageListItem[] }) {
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? pages.filter((p) => p.title.toLowerCase().includes(q))
      : pages;

    const bySurname = new Map<string, PageListItem[]>();
    for (const page of filtered) {
      const key = surnameOf(page.title);
      if (!bySurname.has(key)) bySurname.set(key, []);
      bySurname.get(key)!.push(page);
    }

    return Array.from(bySurname.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([surname, items]) => ({
        surname,
        items: items.sort((a, b) => a.title.localeCompare(b.title)),
      }));
  }, [pages, query]);

  const total = groups.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div className="mt-6">
      <input
        type="search"
        placeholder="Search pages…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className={inputClass}
        aria-label="Search pages"
      />

      {query && (
        <p className="mt-2 text-xs text-muted">
          {total} {total === 1 ? "result" : "results"}
        </p>
      )}

      {groups.length === 0 && (
        <p className="mt-6 text-sm text-muted">No pages match “{query}”.</p>
      )}

      <div className="mt-4 space-y-6">
        {groups.map((group) => (
          <div key={group.surname}>
            <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">
              {group.surname}
            </h2>
            <ul className="mt-2 divide-y divide-border rounded-lg border border-border bg-card">
              {group.items.map((page) => (
                <li key={page.id} className="px-4 py-3 text-sm">
                  <Link href={page.href} className="font-medium hover:underline">
                    {page.title}
                  </Link>
                  {!page.isSelfAuthored && (
                    <span className="text-muted"> — by {page.authorName}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
