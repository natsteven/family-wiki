import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Contents, Prose } from "@/app/prose";
import { formatDate } from "@/lib/format";
import { textLinkClass } from "@/lib/ui";
import { canManagePage, pageWhere, requireViewer } from "@/lib/access";
import { prisma } from "@/lib/db";
import { SharingButton } from "@/app/sharing-button";
import { PersonTagPicker } from "@/app/person-tag-picker";

export default async function PageViewPage(
  props: PageProps<"/pages/[slug]">,
) {
  const { slug } = await props.params;
  const viewer = await requireViewer();
  const page = await prisma.page.findFirst({
    where: { AND: [{ slug }, pageWhere(viewer)] },
    include: {
      author: { select: { name: true } },
      tags: { include: { person: true } },
      person: true,
    },
  });

  if (!page) {
    notFound();
  }

  if (page.person) {
    redirect(`/people/${page.person.slug}`);
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">{page.title}</h1>
        <Link
          href={`/pages/${page.slug}/edit`}
          className="text-sm text-accent hover:underline"
        >
          Edit
        </Link>
      </div>
      <p className="mt-1 text-sm text-muted">
        By {page.author.name}, updated {formatDate(page.updatedAt)}
      </p>
      {(await canManagePage(viewer, page.id)) && (
        <SharingButton kind="page" id={page.id} className={`${textLinkClass} mt-2`} />
      )}
      <div className="mt-6">
        <Contents markdown={page.bodyMarkdown} />
      </div>
      <article className="mt-6">
        <Prose markdown={page.bodyMarkdown} />
      </article>

      <section className="mt-10 border-t border-border pt-6">
        <h2 className="text-sm font-medium text-muted">
          Tagged people
        </h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {page.tags.map((tag) => (
            <Link
              key={tag.id}
              href={`/people/${tag.person.slug}`}
              className="rounded-full border border-border bg-card px-3 py-1.5 text-sm hover:border-accent hover:text-accent"
            >
              {tag.person.name}
            </Link>
          ))}
          <PersonTagPicker
            tagEndpoint={`/api/pages/${page.slug}/tags`}
            excludeIds={page.tags.map((t) => t.personId)}
          />
        </div>
      </section>
    </main>
  );
}
