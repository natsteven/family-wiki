import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { MediaGrid } from "@/app/media-grid";
import { buttonClass } from "@/lib/ui";

export default async function PersonPage(props: PageProps<"/people/[id]">) {
  const { id } = await props.params;

  const person = await prisma.person.findUnique({
    where: { id },
    include: {
      relationshipsAsA: { include: { personB: true } },
      relationshipsAsB: { include: { personA: true } },
      mediaTags: { include: { media: { include: { tags: { include: { person: true } } } } } },
      pageTags: { include: { page: true } },
    },
  });

  if (!person) {
    notFound();
  }

  const children = person.relationshipsAsA
    .filter((r) => r.type === "PARENT_OF")
    .map((r) => r.personB);
  const parents = person.relationshipsAsB
    .filter((r) => r.type === "PARENT_OF")
    .map((r) => r.personA);
  const spouses = [
    ...person.relationshipsAsA
      .filter((r) => r.type === "SPOUSE_OF")
      .map((r) => r.personB),
    ...person.relationshipsAsB
      .filter((r) => r.type === "SPOUSE_OF")
      .map((r) => r.personA),
  ];

  const photos = person.mediaTags
    .map((t) => t.media)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((media) => ({
      id: media.id,
      filename: media.filename,
      kind: media.kind,
      taggedPeople: media.tags.map((t) => ({ id: t.person.id, name: t.person.name })),
    }));

  const linkedPages = person.pageTags
    .map((t) => t.page)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">{person.name}</h1>
        <Link
          href={`/people/${person.id}/edit`}
          className="text-sm text-accent hover:underline"
        >
          Edit
        </Link>
      </div>
      {(person.birthDate || person.deathDate) && (
        <p className="mt-1 text-sm text-muted">
          {person.birthDate ? person.birthDate.toLocaleDateString() : "?"} –{" "}
          {person.deathDate ? person.deathDate.toLocaleDateString() : ""}
        </p>
      )}
      {person.residence && (
        <p className="mt-1 text-sm text-muted">Lives in {person.residence}</p>
      )}
      {person.bio && <p className="mt-4 text-sm leading-6">{person.bio}</p>}

      <div className="mt-6 grid gap-6 sm:grid-cols-3">
        <RelationList title="Parents" people={parents} />
        <RelationList title="Spouse(s)" people={spouses} />
        <RelationList title="Children" people={children} />
      </div>

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Photos</h2>
          <Link href={`/media/upload?personId=${person.id}`} className={buttonClass}>
            + Add photo
          </Link>
        </div>
        <div className="mt-3">
          <MediaGrid items={photos} />
        </div>
      </section>

      {linkedPages.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">Pages about {person.name}</h2>
          <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-card">
            {linkedPages.map((page) => (
              <li key={page.id} className="px-4 py-3 text-sm">
                <Link
                  href={`/pages/${page.slug}`}
                  className="font-medium hover:underline"
                >
                  {page.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function RelationList({
  title,
  people,
}: {
  title: string;
  people: { id: string; name: string }[];
}) {
  if (people.length === 0) return null;
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
        {title}
      </h3>
      <ul className="mt-2 space-y-1">
        {people.map((p) => (
          <li key={p.id}>
            <Link
              href={`/people/${p.id}`}
              className="text-sm font-medium hover:underline"
            >
              {p.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
