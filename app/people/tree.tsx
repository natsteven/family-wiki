import Link from "next/link";
import { prisma } from "@/lib/db";

type PersonWithLinks = Awaited<ReturnType<typeof loadPeople>>[number];

async function loadPeople() {
  return prisma.person.findMany({
    include: {
      relationshipsAsA: true, // this person is personA: PARENT_OF/SPOUSE_OF -> personB
      relationshipsAsB: true, // this person is personB: PARENT_OF/SPOUSE_OF -> personA
    },
  });
}

interface Row {
  members: PersonWithLinks[]; // 1 person, or 2 if a couple
}

function spouseOf(person: PersonWithLinks, all: PersonWithLinks[]): PersonWithLinks | null {
  const spouseId =
    person.relationshipsAsA.find((r) => r.type === "SPOUSE_OF")?.personBId ??
    person.relationshipsAsB.find((r) => r.type === "SPOUSE_OF")?.personAId;
  return spouseId ? (all.find((p) => p.id === spouseId) ?? null) : null;
}

function childrenOf(person: PersonWithLinks, all: PersonWithLinks[]): PersonWithLinks[] {
  const childIds = person.relationshipsAsA
    .filter((r) => r.type === "PARENT_OF")
    .map((r) => r.personBId);
  return all.filter((p) => childIds.includes(p.id));
}

function childrenOfRow(row: Row, all: PersonWithLinks[]): PersonWithLinks[] {
  const seen = new Set<string>();
  const children: PersonWithLinks[] = [];
  for (const member of row.members) {
    for (const child of childrenOf(member, all)) {
      if (!seen.has(child.id)) {
        seen.add(child.id);
        children.push(child);
      }
    }
  }
  return children;
}

function hasParentIn(person: PersonWithLinks, all: PersonWithLinks[]): boolean {
  return person.relationshipsAsB.some(
    (r) => r.type === "PARENT_OF" && all.some((p) => p.id === r.personAId),
  );
}

function TreeRow({
  row,
  all,
  rendered,
}: {
  row: Row;
  all: PersonWithLinks[];
  rendered: Set<string>;
}) {
  const children = childrenOfRow(row, all).filter((child) => !rendered.has(child.id));
  const childRows = groupIntoRows(children, all);
  for (const child of children) rendered.add(child.id);

  return (
    <li className="mt-1">
      <div className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-background">
        {row.members.map((person, i) => {
          // Only spouses (not the first/blood member of a row) can be "married in",
          // and only if they have no recorded parents of their own.
          const marriedIn = i > 0 && !hasParentIn(person, all);
          return (
            <span key={person.id} className="flex items-center gap-2">
              {i > 0 && <span className="text-accent">&#10084;</span>}
              <Link
                href={`/people/${person.slug}`}
                className="text-sm font-medium hover:text-accent"
              >
                {person.name}
              </Link>
              {marriedIn && (
                <span
                  title="Married into the family"
                  className="rounded-full border border-border px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted"
                >
                  married in
                </span>
              )}
            </span>
          );
        })}
      </div>
      {childRows.length > 0 && (
        <details className="ml-4 border-l border-border pl-4">
          <summary className="cursor-pointer select-none text-xs text-muted hover:text-accent">
            {childRows.length === 1 ? "1 child" : `${childRows.length} children`}
          </summary>
          <ul>
            {childRows.map((childRow) => (
              <TreeRow
                key={childRow.members[0].id}
                row={childRow}
                all={all}
                rendered={rendered}
              />
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function groupIntoRows(people: PersonWithLinks[], all: PersonWithLinks[]): Row[] {
  const consumed = new Set<string>();
  const rows: Row[] = [];

  for (const person of people) {
    if (consumed.has(person.id)) continue;
    consumed.add(person.id);

    // Look for the spouse across everyone, not just this slice, so a
    // married-in partner (who has no parents of their own, and so would
    // otherwise surface as an unrelated root) gets attached to their
    // blood-relative partner's row instead. If the spouse has their own
    // recorded parents, leave them to appear solo under their own
    // parents' branch instead of duplicating them here.
    const spouse = spouseOf(person, all);
    if (spouse && !consumed.has(spouse.id) && !hasParentIn(spouse, all)) {
      consumed.add(spouse.id);
      rows.push({ members: [person, spouse] });
    } else {
      rows.push({ members: [person] });
    }
  }

  return rows;
}

export async function FamilyTree() {
  const people = await loadPeople();

  if (people.length === 0) {
    return <p className="text-sm text-muted">No family members added yet.</p>;
  }

  const hasParent = new Set(
    people
      .filter((p) => p.relationshipsAsB.some((r) => r.type === "PARENT_OF"))
      .map((p) => p.id),
  );
  // A parentless person whose spouse does have parents recorded married into
  // the family — they belong on their spouse's row, not as their own root.
  const marriedIntoNonRoot = new Set(
    people
      .filter((p) => !hasParent.has(p.id))
      .filter((p) => {
        const spouse = spouseOf(p, people);
        return spouse && hasParent.has(spouse.id);
      })
      .map((p) => p.id),
  );
  const roots = people.filter((p) => !hasParent.has(p.id) && !marriedIntoNonRoot.has(p.id));

  const rendered = new Set<string>();
  const rootRows = groupIntoRows(roots, people);
  for (const row of rootRows) {
    for (const member of row.members) rendered.add(member.id);
  }

  return (
    <ul>
      {rootRows.map((row) => (
        <TreeRow key={row.members[0].id} row={row} all={people} rendered={rendered} />
      ))}
    </ul>
  );
}
