import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getOnboarding } from "@/lib/onboarding";
import { MediaGrid } from "@/app/media-grid";
import { buttonClass } from "@/lib/ui";

export default async function PersonPage(props: PageProps<"/people/[slug]">) {
  const { slug } = await props.params;

  const person = await prisma.person.findUnique({
    where: { slug },
    include: {
      page: true,
      relationshipsAsA: { include: { personB: true } },
      relationshipsAsB: { include: { personA: true } },
      mediaTags: { include: { media: { include: { tags: { include: { person: true } } } } } },
      pageTags: { include: { page: true } },
      albumTags: { include: { album: { include: { coverMedia: true } } } },
    },
  });

  if (!person) {
    notFound();
  }

  const session = await auth();
  const isMine = !!session?.user?.id && person.userId === session.user.id;
  const onboarding = isMine ? await getOnboarding(session!.user!.id!) : null;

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
  const formerSpouses = [
    ...person.relationshipsAsA
      .filter((r) => r.type === "EX_SPOUSE_OF")
      .map((r) => r.personB),
    ...person.relationshipsAsB
      .filter((r) => r.type === "EX_SPOUSE_OF")
      .map((r) => r.personA),
  ];

  const photos = person.mediaTags
    .map((t) => t.media)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((media) => ({
      id: media.id,
      filename: media.filename,
      title: media.title,
      kind: media.kind,
      taggedPeople: media.tags.map((t) => ({
        id: t.person.id,
        slug: t.person.slug,
        name: t.person.name,
      })),
    }));

  const linkedPages = person.pageTags
    .map((t) => t.page)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  const albums = person.albumTags
    .map((t) => t.album)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-8">
      <div className="flex items-start gap-4">
        {person.photoMediaId && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/media/${person.photoMediaId}/thumbnail`}
            alt={person.name}
            className="h-20 w-20 shrink-0 rounded-full object-cover"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-2xl font-bold tracking-tight">{person.name}</h1>
            <Link
              href={`/people/${person.slug}/edit`}
              className="text-sm text-accent hover:underline"
            >
              Edit
            </Link>
          </div>
          {person.nickname && (
            <p className="mt-1 text-sm text-muted">Known as {person.nickname}</p>
          )}
          {(person.birthDate || person.deathDate) && (
            <p className="mt-1 text-sm text-muted">
              {person.birthDate ? person.birthDate.toLocaleDateString() : "?"} –{" "}
              {person.deathDate ? person.deathDate.toLocaleDateString() : ""}
            </p>
          )}
          {person.birthPlace && (
            <p className="mt-1 text-sm text-muted">Born in {person.birthPlace}</p>
          )}
          {person.residence && (
            <p className="mt-1 text-sm text-muted">Lives in {person.residence}</p>
          )}
        </div>
      </div>
      {onboarding && !onboarding.finished && (
        <p className="mt-4 text-sm">
          <Link
            href={`/welcome/${onboarding.unanswered[0] ?? "hello"}`}
            className="font-medium text-accent hover:underline"
          >
            Answer the welcome questions
          </Link>
        </p>
      )}

      <div className="mt-6 grid gap-6 sm:grid-cols-3">
        <RelationList title="Parents" people={parents} />
        <RelationList title="Spouse(s)" people={spouses} />
        <RelationList title="Children" people={children} />
        <RelationList title="Former spouse(s)" people={formerSpouses} />
      </div>

      {person.page.bodyMarkdown && (
        <article className="mt-6 space-y-4 text-[15px] leading-7 [&_a]:text-accent [&_a]:hover:underline [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_strong]:font-semibold">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {person.page.bodyMarkdown}
          </ReactMarkdown>
        </article>
      )}

      {person.ownWords && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">In their own words</h2>
          <blockquote className="mt-2 whitespace-pre-line border-l-2 border-accent pl-4 text-[15px] leading-7">
            {person.ownWords}
          </blockquote>
        </section>
      )}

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

      {albums.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">Albums</h2>
          <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {albums.map((album) => (
              <Link
                key={album.id}
                href={`/albums/${album.slug}`}
                className="overflow-hidden rounded-lg border border-border bg-card"
              >
                {album.coverMedia && album.coverMedia.kind === "PHOTO" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/media/${album.coverMedia.id}/thumbnail`}
                    alt={album.title}
                    className="h-32 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-32 w-full items-center justify-center bg-background text-sm text-muted">
                    No cover
                  </div>
                )}
                <div className="p-2">
                  <div className="truncate text-sm font-medium">
                    {album.title}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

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
  people: { slug: string; name: string }[];
}) {
  if (people.length === 0) return null;
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
        {title}
      </h3>
      <ul className="mt-2 space-y-1">
        {people.map((p) => (
          <li key={p.slug}>
            <Link
              href={`/people/${p.slug}`}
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
