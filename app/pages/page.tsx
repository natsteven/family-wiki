import Link from "next/link";
import { prisma } from "@/lib/db";
import { buttonClass } from "@/lib/ui";

export default async function PagesListPage() {
  const pages = await prisma.page.findMany({
    orderBy: { updatedAt: "desc" },
    include: { author: { select: { name: true } }, person: true },
  });

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Pages</h1>
        <Link href="/pages/new" className={buttonClass}>
          + New page
        </Link>
      </div>
      <ul className="mt-6 divide-y divide-border rounded-lg border border-border bg-card">
        {pages.map((page) => (
          <li key={page.id} className="px-4 py-3 text-sm">
            <Link
              href={page.person ? `/people/${page.person.slug}` : `/pages/${page.slug}`}
              className="font-medium hover:underline"
            >
              {page.title}
            </Link>
            <span className="text-muted"> — by {page.author.name}</span>
          </li>
        ))}
        {pages.length === 0 && (
          <li className="px-4 py-3 text-sm text-muted">No pages yet.</li>
        )}
      </ul>
    </main>
  );
}
