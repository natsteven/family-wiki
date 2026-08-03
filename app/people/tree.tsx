import Link from "next/link";
import { prisma } from "@/lib/db";

type PersonWithParentLinks = Awaited<ReturnType<typeof loadPeople>>[number];

async function loadPeople() {
  return prisma.person.findMany({
    include: {
      relationshipsAsA: true, // this person is personA: PARENT_OF -> personB is their child
      relationshipsAsB: true, // this person is personB: PARENT_OF -> personA is their parent
    },
  });
}

function childrenOf(person: PersonWithParentLinks, all: PersonWithParentLinks[]) {
  const childIds = person.relationshipsAsA
    .filter((r) => r.type === "PARENT_OF")
    .map((r) => r.personBId);
  return all.filter((p) => childIds.includes(p.id));
}

function TreeNode({
  person,
  all,
  depth,
  rendered,
}: {
  person: PersonWithParentLinks;
  all: PersonWithParentLinks[];
  depth: number;
  rendered: Set<string>;
}) {
  const children = childrenOf(person, all).filter((child) => !rendered.has(child.id));
  for (const child of children) rendered.add(child.id);

  return (
    <div className={depth > 0 ? "mt-2 border-l border-border pl-4" : "mt-2"}>
      <Link
        href={`/people/${person.id}`}
        className="inline-block rounded-md px-2 py-1 text-sm font-medium hover:bg-background"
      >
        {person.name}
      </Link>
      {children.map((child) => (
        <TreeNode
          key={child.id}
          person={child}
          all={all}
          depth={depth + 1}
          rendered={rendered}
        />
      ))}
    </div>
  );
}

export async function FamilyTree() {
  const people = await loadPeople();

  const hasParent = new Set(
    people.flatMap((p) =>
      p.relationshipsAsB.filter((r) => r.type === "PARENT_OF").map(() => p.id),
    ),
  );
  const roots = people.filter((p) => !hasParent.has(p.id));

  if (people.length === 0) {
    return <p className="text-sm text-muted">No family members added yet.</p>;
  }

  const rendered = new Set<string>();

  return (
    <div>
      {roots.map((root) => (
        <TreeNode key={root.id} person={root} all={people} depth={0} rendered={rendered} />
      ))}
    </div>
  );
}
