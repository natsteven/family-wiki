import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { MediaGrid } from "@/app/media-grid";
import { Contents, Prose } from "@/app/prose";
import { formatDate } from "@/lib/format";
import {
  mainClass,
  pageTitleClass,
  secondaryButtonClass,
  sectionTitleClass,
  textLinkClass,
} from "@/lib/ui";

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

  // Profile photo if one is set, otherwise the newest photo they're tagged in.
  const portraitId =
    person.photoMediaId ?? photos.find((p) => p.kind === "PHOTO")?.id ?? null;

  const linkedPages = person.pageTags
    .map((t) => t.page)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  const albums = person.albumTags
    .map((t) => t.album)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const lifespan =
    person.birthDate || person.deathDate
      ? person.deathDate
        ? `${person.birthDate ? formatDate(person.birthDate) : "?"} – ${formatDate(person.deathDate)}`
        : `Born ${formatDate(person.birthDate!)}`
      : null;

  const body = person.page.bodyMarkdown;

  return (
    <main className={`${mainClass} max-w-3xl`}>
      <header className="flex items-start gap-5 sm:gap-7">
        <Portrait mediaId={portraitId} name={person.name} />
        <div className="min-w-0 flex-1 pt-1">
          <h1 className={pageTitleClass}>{person.name}</h1>
          {lifespan && <p className="mt-2 text-sm text-muted">{lifespan}</p>}
          {person.residence && (
            <p className="mt-0.5 text-sm text-muted">Lives in {person.residence}</p>
          )}
          <Link
            href={`/people/${person.slug}/edit`}
            className={`${textLinkClass} mt-3 inline-block`}
          >
            Edit details
          </Link>
        </div>
      </header>

      {person.bio && (
        <p className="mt-6 max-w-xl font-serif text-xl italic leading-snug">
          {person.bio}
        </p>
      )}

      {(parents.length > 0 ||
        spouses.length > 0 ||
        children.length > 0 ||
        formerSpouses.length > 0) && (
        <dl className="mt-8 divide-y divide-border border-y border-border">
          <Relation title="Parents" people={parents} />
          <Relation title={spouses.length > 1 ? "Spouses" : "Spouse"} people={spouses} />
          <Relation title="Children" people={children} />
          <Relation
            title={formerSpouses.length > 1 ? "Former spouses" : "Former spouse"}
            people={formerSpouses}
          />
        </dl>
      )}

      {body ? (
        <>
          <div className="mt-8">
            <Contents markdown={body} />
          </div>
          <article className="mt-8">
            <Prose markdown={body} />
          </article>
        </>
      ) : (
        <p className="mt-8 text-sm text-muted">
          No story written yet.{" "}
          <Link href={`/people/${person.slug}/edit`} className={textLinkClass}>
            Start one
          </Link>
        </p>
      )}

      <section className="mt-14">
        <div className="flex items-center justify-between gap-4">
          <h2 className={sectionTitleClass}>Photos</h2>
          <Link
            href={`/media/upload?personId=${person.id}`}
            className={secondaryButtonClass}
          >
            Add photo
          </Link>
        </div>
        <div className="mt-4">
          <MediaGrid items={photos} />
        </div>
      </section>

      {albums.length > 0 && (
        <section className="mt-14">
          <h2 className={sectionTitleClass}>Albums</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
            {albums.map((album) => (
              <Link key={album.id} href={`/albums/${album.slug}`} className="group block">
                <div className="print">
                  {album.coverMedia && album.coverMedia.kind === "PHOTO" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/media/${album.coverMedia.id}/thumbnail`}
                      alt=""
                      className="aspect-square w-full object-cover"
                    />
                  ) : (
                    <div className="flex aspect-square w-full items-center justify-center bg-background text-sm text-muted">
                      No cover
                    </div>
                  )}
                </div>
                <div className="mt-2 truncate font-serif text-lg group-hover:text-accent">
                  {album.title}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {linkedPages.length > 0 && (
        <section className="mt-14">
          <h2 className={sectionTitleClass}>Pages about {person.name.split(" ")[0]}</h2>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {linkedPages.map((page) => (
              <li key={page.id}>
                <Link
                  href={`/pages/${page.slug}`}
                  className="block py-3 font-serif text-lg hover:text-accent"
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

function Portrait({ mediaId, name }: { mediaId: string | null; name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("");
  return (
    <div className="print w-24 shrink-0 -rotate-2 sm:w-36">
      {mediaId ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/media/${mediaId}/thumbnail`}
          alt={`Photo of ${name}`}
          className="aspect-[4/5] w-full object-cover"
        />
      ) : (
        <div className="flex aspect-[4/5] w-full items-center justify-center bg-accent-soft font-serif text-3xl text-accent sm:text-5xl">
          {initials}
        </div>
      )}
    </div>
  );
}

function Relation({
  title,
  people,
}: {
  title: string;
  people: { slug: string; name: string }[];
}) {
  if (people.length === 0) return null;
  return (
    <div className="flex gap-4 py-3">
      <dt className="w-28 shrink-0 pt-0.5 text-sm text-muted">{title}</dt>
      <dd className="flex flex-wrap gap-x-4 gap-y-1">
        {people.map((p) => (
          <Link
            key={p.slug}
            href={`/people/${p.slug}`}
            className="font-serif text-lg leading-snug hover:text-accent"
          >
            {p.name}
          </Link>
        ))}
      </dd>
    </div>
  );
}
