import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import {
  albumWhere,
  canManage,
  canManagePage,
  findVisibleMedia,
  findVisiblePage,
  mediaWhere,
  pageWhere,
  requireViewer,
} from "@/lib/access";
import { albumCover, albumCoverInclude } from "@/lib/album-cover";
import { prisma } from "@/lib/db";
import { SharingButton } from "@/app/sharing-button";
import { getOnboarding } from "@/lib/onboarding";
import { MediaGrid } from "@/app/media-grid";
import { Spotlight } from "@/app/spotlight";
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
  // The "how to edit" walkthrough: ?tour=edit spotlights the Edit button,
  // ?tour=done is shown after saving from the walkthrough.
  const tourParam = (await props.searchParams).tour;
  const tour = tourParam === "edit" || tourParam === "done" ? tourParam : null;

  const viewer = await requireViewer();
  const person = await prisma.person.findUnique({
    where: { slug },
    include: {
      page: true,
      relationshipsAsA: { include: { personB: true } },
      relationshipsAsB: { include: { personA: true } },
      mediaTags: {
        where: { media: { is: mediaWhere(viewer) } },
        include: { media: { include: { tags: { include: { person: true } } } } },
      },
      pageTags: { where: { page: { is: pageWhere(viewer) } }, include: { page: true } },
      albumTags: {
        where: { album: { is: albumWhere(viewer) } },
        include: { album: { include: albumCoverInclude(mediaWhere(viewer)) } },
      },
    },
  });

  if (!person) {
    notFound();
  }

  const session = await auth();
  // Without access to the page, only what the tree shows anyway: the name,
  // years and family links. Photos have their own settings.
  const canSee = (await findVisiblePage(viewer, person.page.slug)) !== null;
  const canShare = canSee && (await canManagePage(viewer, person.pageId));
  const photoMediaId =
    person.photoMediaId && (await findVisibleMedia(viewer, person.photoMediaId))
      ? person.photoMediaId
      : null;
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
      canManage: canManage(viewer, media.uploaderId),
      taggedPeople: media.tags.map((t) => ({
        id: t.person.id,
        slug: t.person.slug,
        name: t.person.name,
      })),
    }));

  // Profile photo if one is set, otherwise the newest photo they're tagged in.
  const portraitId =
    photoMediaId ?? photos.find((p) => p.kind === "PHOTO")?.id ?? null;

  const linkedPages = person.pageTags
    .map((t) => t.page)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  const albums = person.albumTags
    .map((t) => ({ ...t.album, coverId: albumCover(t.album) }))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const showDate = (d: Date) => (canSee ? formatDate(d) : String(d.getUTCFullYear()));
  const lifespan =
    person.birthDate || person.deathDate
      ? person.deathDate
        ? `${person.birthDate ? showDate(person.birthDate) : "?"} – ${showDate(person.deathDate)}`
        : `Born ${showDate(person.birthDate!)}`
      : null;

  const body = person.page.bodyMarkdown;

  return (
    <main className={`${mainClass} max-w-3xl`}>
      <header className="flex items-start gap-5 sm:gap-7">
        <Portrait mediaId={portraitId} name={person.name} />
        <div className="min-w-0 flex-1 pt-1">
          <h1 className={pageTitleClass}>{person.name}</h1>
          {canSee && person.nickname && (
            <p className="mt-1 text-sm text-muted">Known as {person.nickname}</p>
          )}
          {lifespan && <p className="mt-2 text-sm text-muted">{lifespan}</p>}
          {canSee && person.birthPlace && (
            <p className="mt-0.5 text-sm text-muted">Born in {person.birthPlace}</p>
          )}
          {canSee && person.residence && (
            <p className="mt-0.5 text-sm text-muted">Lives in {person.residence}</p>
          )}
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            {canSee && (
              <Link
                id="edit-page-link"
                href={`/people/${person.slug}/edit${tour === "edit" ? "?tour=edit" : ""}`}
                className={textLinkClass}
              >
                Edit details
              </Link>
            )}
            {canShare && (
              <SharingButton kind="page" id={person.pageId} className={textLinkClass} />
            )}
          </div>
        </div>
      </header>

      {tour === "edit" && (
        <Spotlight targetId="edit-page-link" title="This is how you edit a page" dismissHref="/">
          <p>
            Every page has this button. It lets you change the details, add to
            the story, and fix anything that&apos;s wrong.
          </p>
          <p className="mt-2 font-medium">Tap &ldquo;Edit details&rdquo; to try it.</p>
        </Spotlight>
      )}

      {tour === "done" && (
        <div className="mt-6 rounded-xl border border-accent bg-accent-soft p-5">
          <h2 className="font-serif text-xl font-medium">That&apos;s all there is to it</h2>
          <p className="mt-2 text-[15px] leading-6">
            Your change is live. Every page has the same
            Edit button, so you can add to anyone&apos;s page the same way. Every
            change is kept in a history, so nothing is lost by trying.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex min-h-11 items-center rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-foreground hover:opacity-90"
          >
            Go to the home page
          </Link>
        </div>
      )}

      {onboarding && !onboarding.finished && (
        <p className="mt-4 text-sm">
          <Link
            href={`/welcome/${onboarding.unanswered[0] ?? "hello"}`}
            className={textLinkClass}
          >
            Answer the welcome questions
          </Link>
        </p>
      )}

      {canSee && person.bio && (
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

      {!canSee ? (
        <p className="mt-8 text-sm text-muted">
          The rest of this page is only shared with some of the family.
        </p>
      ) : body ? (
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

      {canSee && person.ownWords && (
        <section className="mt-10">
          <h2 className={sectionTitleClass}>In their own words</h2>
          <blockquote className="mt-3 whitespace-pre-line border-l-2 border-accent pl-4 text-[15px] leading-7">
            {person.ownWords}
          </blockquote>
        </section>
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
                  {album.coverId ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/media/${album.coverId}/thumbnail`}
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
