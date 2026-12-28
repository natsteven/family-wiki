import Link from "next/link";
import { pageWhere, requireViewer } from "@/lib/access";
import { prisma } from "@/lib/db";
import { buttonClass } from "@/lib/ui";
import { PagesBrowser, type PageListItem } from "@/app/pages/pages-browser";

export default async function PagesListPage() {
  const pages = await prisma.page.findMany({
    where: pageWhere(await requireViewer()),
    orderBy: { updatedAt: "desc" },
    include: { author: { select: { name: true } }, person: true },
  });

  const items: PageListItem[] = pages.map((page) => ({
    id: page.id,
    slug: page.slug,
    title: page.title,
    href: page.person ? `/people/${page.person.slug}` : `/pages/${page.slug}`,
    authorName: page.author.name,
    isSelfAuthored: page.author.name === page.title,
  }));

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">Pages</h1>
        <Link href="/pages/new" className={buttonClass}>
          New page
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No pages yet.</p>
      ) : (
        <PagesBrowser pages={items} />
      )}
    </main>
  );
}
