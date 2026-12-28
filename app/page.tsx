import Link from "next/link";
import { mediaWhere, pageWhere, requireViewer } from "@/lib/access";
import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { sectionTitleClass, textLinkClass } from "@/lib/ui";

// Slight, fixed tilts so the photo spread looks like prints laid on a table.
const TILTS = ["-rotate-3", "rotate-2", "-rotate-1", "rotate-3", "-rotate-2", "rotate-1"];

export default async function Home() {
  const viewer = await requireViewer();
  const [recentPages, recentPhotos, peopleCount] = await Promise.all([
    prisma.page.findMany({
      where: { AND: [{ bodyMarkdown: { not: "" } }, pageWhere(viewer)] },
      orderBy: { updatedAt: "desc" },
      take: 6,
      include: { author: { select: { name: true } }, person: true },
    }),
    prisma.media.findMany({
      where: { AND: [{ kind: "PHOTO" }, mediaWhere(viewer)] },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.person.count(),
  ]);
  // Admins see pending "forgot password" requests here, since there's no
  // email to tell them.
  const session = await auth();
  const resetRequestCount =
    session?.user?.role === "ADMIN"
      ? await prisma.user.count({ where: { passwordResetRequestedAt: { not: null } } })
      : 0;
  const linkRequestCount = viewer.isAdmin
    ? await prisma.familyLinkChange.count({ where: { status: "PENDING" } })
    : 0;
  const myPageSlug = session?.user?.personSlug;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-12 pt-8 sm:px-8 sm:pt-14">
      {resetRequestCount > 0 && (
        <p className="mb-8 rounded-lg border border-accent bg-accent-soft px-4 py-3 text-sm">
          {resetRequestCount === 1
            ? "Someone has asked for a password reset."
            : `${resetRequestCount} people have asked for a password reset.`}{" "}
          <Link href="/admin/accounts" className={textLinkClass}>
            Send them a link
          </Link>
        </p>
      )}
      {linkRequestCount > 0 && (
        <p className="mb-8 rounded-lg border border-accent bg-accent-soft px-4 py-3 text-sm">
          {linkRequestCount === 1
            ? "Someone has asked to change a family link."
            : `There are ${linkRequestCount} requests to change family links.`}{" "}
          <Link href="/admin/family-links" className={textLinkClass}>
            Check them
          </Link>
        </p>
      )}
      <section className="grid items-center gap-10 md:grid-cols-[1fr_1.1fr]">
        <div>
          <h1 className="font-serif text-4xl font-medium leading-[1.1] tracking-tight sm:text-5xl">
            Our family, in stories and photographs
          </h1>
          <p className="mt-4 max-w-md text-muted">
            {peopleCount} people in the tree so far. Read their stories, browse
            the photos, and add what you remember.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/people"
              className="inline-flex min-h-10 items-center rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-foreground hover:opacity-90"
            >
              Explore the family tree
            </Link>
            <Link
              href="/gallery"
              className="inline-flex min-h-10 items-center rounded-full border border-border bg-card px-5 py-2 text-sm font-medium hover:border-accent hover:text-accent"
            >
              Browse photos
            </Link>
          </div>
          <div className="mt-6 max-w-md rounded-xl border border-border bg-card p-4 text-sm leading-6">
            <p className="font-medium">This site is everyone&apos;s to add to</p>
            <p className="mt-1 text-muted">
              Anyone in the family with a login can add or change people,
              stories and photos, using the Edit button on any page. Every change
              is kept in a history, so nothing is lost by trying.
            </p>
            {myPageSlug && (
              <Link
                href={`/people/${myPageSlug}?tour=edit`}
                className={`${textLinkClass} mt-2 inline-block`}
              >
                Show me how to edit my page
              </Link>
            )}
          </div>
        </div>

        {recentPhotos.length > 0 ? (
          <Link
            href="/gallery"
            aria-label="Recent photos, open the gallery"
            className="grid grid-cols-3 gap-3 px-2 sm:gap-4"
          >
            {recentPhotos.map((photo, i) => (
              <div
                key={photo.id}
                className={`print ${TILTS[i % TILTS.length]} ${i % 2 ? "translate-y-3" : ""}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/media/${photo.id}/thumbnail`}
                  alt=""
                  className="aspect-square w-full object-cover"
                />
              </div>
            ))}
          </Link>
        ) : (
          <p className="text-sm text-muted">
            No photos yet.{" "}
            <Link href="/media/upload" className={textLinkClass}>
              Upload the first one
            </Link>
          </p>
        )}
      </section>

      <section className="mt-16 max-w-2xl">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className={sectionTitleClass}>Recently updated</h2>
          <Link href="/pages" className={textLinkClass}>
            All pages
          </Link>
        </div>
        {recentPages.length > 0 ? (
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {recentPages.map((page) => (
              <li key={page.id}>
                <Link
                  href={page.person ? `/people/${page.person.slug}` : `/pages/${page.slug}`}
                  className="flex items-baseline justify-between gap-3 py-3 hover:text-accent"
                >
                  <span className="font-serif text-lg leading-snug">{page.title}</span>
                  <span className="shrink-0 text-xs text-muted">
                    {formatDate(page.updatedAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">
            Nothing written yet.{" "}
            <Link href="/pages/new" className={textLinkClass}>
              Write the first page
            </Link>
          </p>
        )}
      </section>
    </main>
  );
}
