import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { prisma } from "@/lib/db";
import { PersonTagPicker } from "@/app/person-tag-picker";

export default async function PageViewPage(
  props: PageProps<"/pages/[slug]">,
) {
  const { slug } = await props.params;
  const page = await prisma.page.findUnique({
    where: { slug },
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
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">{page.title}</h1>
        <Link
          href={`/pages/${page.slug}/edit`}
          className="text-sm text-accent hover:underline"
        >
          Edit
        </Link>
      </div>
      <p className="mt-1 text-sm text-muted">
        By {page.author.name} — updated {page.updatedAt.toLocaleDateString()}
      </p>
      <article className="mt-6 space-y-4 text-[15px] leading-7 [&_a]:text-accent [&_a]:hover:underline [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_strong]:font-semibold">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>
          {page.bodyMarkdown}
        </ReactMarkdown>
      </article>

      <section className="mt-10 border-t border-border pt-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Tagged people
        </h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {page.tags.map((tag) => (
            <Link
              key={tag.id}
              href={`/people/${tag.person.slug}`}
              className="rounded-full border border-border px-3 py-1 text-sm hover:border-accent hover:text-accent"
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
