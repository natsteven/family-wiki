import Link from "next/link";
import { auth } from "@/lib/auth";
import { findVisiblePageIds, mediaWhere, requireViewer } from "@/lib/access";
import { prisma } from "@/lib/db";
import { countLineal, indexRelationships, layoutTree, treeScope } from "@/lib/family-graph";
import { buttonClass } from "@/lib/ui";
import { TreeView, type TreePerson } from "./tree-view";

function yearsOf(birth: Date | null, death: Date | null) {
  const b = birth?.getUTCFullYear();
  const d = death?.getUTCFullYear();
  if (b && d) return `${b}–${d}`;
  if (b) return `b. ${b}`;
  if (d) return `d. ${d}`;
  return null;
}

// First real paragraph of a page, as plain text for a preview.
function excerptOf(markdown: string) {
  const para = markdown
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .find((p) => p && !/^(#|>|<!--|- |\* |\|)/.test(p));
  if (!para) return null;
  const text = para
    .replace(/\s*\[p\w* \d{1,2}(?::\d{2}){1,2}\]/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "");
  return text.length > 240 ? `${text.slice(0, 240).replace(/\s+\S*$/, "")}…` : text;
}

export default async function PeoplePage(props: PageProps<"/people">) {
  const { focus } = await props.searchParams;
  const focusSlug = typeof focus === "string" ? focus : undefined;

  const access = await requireViewer();
  const [session, people, rels, visiblePageIds] = await Promise.all([
    auth(),
    prisma.person.findMany({
      include: {
        page: { select: { bodyMarkdown: true } },
        mediaTags: {
          where: { media: { is: { AND: [{ kind: "PHOTO" }, mediaWhere(access)] } } },
          orderBy: { media: { createdAt: "desc" } },
          take: 1,
          select: { mediaId: true },
        },
      },
    }),
    prisma.relationship.findMany({
      select: { personAId: true, personBId: true, type: true },
    }),
    findVisiblePageIds(access),
  ]);

  if (people.length === 0) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
        <h1 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">Family tree</h1>
        <p className="mt-4 text-sm text-muted">
          No one in the tree yet.{" "}
          <Link href="/people/new" className="font-medium text-accent hover:underline">
            Add the first person
          </Link>
        </p>
      </main>
    );
  }

  const index = indexRelationships(rels);
  const viewer = session?.user?.id
    ? people.find((p) => p.userId === session.user!.id)
    : undefined;

  // Whose tree: ?focus= if given, else the signed-in person's own, else the
  // person whose tree covers the most of the family (of those, the one with
  // parents recorded and then the fewest direct ancestors + descendants,
  // which favours the middle generations over the youngest grandchild).
  const focusPerson =
    (focusSlug && people.find((p) => p.slug === focusSlug)) ||
    viewer ||
    people
      .map((p) => ({
        p,
        size: treeScope(p.id, index).size,
        hasParents: index.parents.has(p.id) ? 0 : 1,
        lineal: countLineal(p.id, index),
      }))
      .sort(
        (a, b) =>
          b.size - a.size ||
          a.hasParents - b.hasParents ||
          a.lineal - b.lineal ||
          a.p.name.localeCompare(b.p.name),
      )[0].p;

  const scope = treeScope(focusPerson.id, index);
  const layout = layoutTree(scope, index);
  // Names, years and links are open to everyone so the tree has no holes; the
  // photo and text only show to those who may see them.
  const photoIds = people.flatMap((p) => p.photoMediaId ?? []);
  const visiblePhotos = new Set(
    (
      await prisma.media.findMany({
        where: { AND: [{ id: { in: photoIds } }, mediaWhere(access)] },
        select: { id: true },
      })
    ).map((m) => m.id),
  );
  const byId = new Map(people.map((p) => [p.id, p]));

  const treePeople: TreePerson[] = layout.people.map(({ id, x, y }) => {
    const p = byId.get(id)!;
    return {
      id,
      x,
      y,
      slug: p.slug,
      name: p.name,
      years: yearsOf(p.birthDate, p.deathDate),
      photoId: (p.photoMediaId && visiblePhotos.has(p.photoMediaId)
          ? p.photoMediaId
          : p.mediaTags[0]?.mediaId) ?? null,
      excerpt: visiblePageIds.has(p.pageId) ? p.bio || excerptOf(p.page.bodyMarkdown) : null,
    };
  });

  const isOwnTree = viewer?.id === focusPerson.id;
  const firstName = focusPerson.name.split(" ")[0];

  return (
    <main className="flex h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-var(--tabbar-h)-env(safe-area-inset-bottom))] flex-col md:h-[calc(100dvh-3.5rem)]">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-8">
        <div className="min-w-0">
          <h1 className="truncate font-serif text-2xl font-medium tracking-tight sm:text-3xl">
            {isOwnTree ? "Your family tree" : `${firstName}’s family tree`}
          </h1>
          <p className="text-xs text-muted">
            {scope.size} {scope.size === 1 ? "person" : "people"}. Drag to move around, tap someone to see more.
          </p>
        </div>
        <Link href="/people/new" className={`${buttonClass} shrink-0`}>
          Add person
        </Link>
      </div>
      <TreeView
        key={focusPerson.id}
        people={treePeople}
        focusId={focusPerson.id}
        viewerId={viewer?.id ?? null}
        width={layout.width}
        height={layout.height}
        partnerLinks={layout.partnerLinks}
        childPaths={layout.childPaths}
      />
    </main>
  );
}
