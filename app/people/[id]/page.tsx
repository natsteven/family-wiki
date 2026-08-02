import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";

export default async function PersonPage(props: PageProps<"/people/[id]">) {
  const { id } = await props.params;

  const person = await prisma.person.findUnique({
    where: { id },
    include: {
      relationshipsAsA: { include: { personB: true } },
      relationshipsAsB: { include: { personA: true } },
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

  return (
    <main style={{ maxWidth: 640, margin: "2rem auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>{person.name}</h1>
        <Link href={`/people/${person.id}/edit`}>Edit</Link>
      </div>
      {(person.birthDate || person.deathDate) && (
        <p style={{ color: "#666" }}>
          {person.birthDate ? person.birthDate.toLocaleDateString() : "?"} –{" "}
          {person.deathDate ? person.deathDate.toLocaleDateString() : ""}
        </p>
      )}
      {person.bio && <p>{person.bio}</p>}

      <RelationList title="Parents" people={parents} />
      <RelationList title="Spouse(s)" people={spouses} />
      <RelationList title="Children" people={children} />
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
    <div style={{ marginTop: 16 }}>
      <h3>{title}</h3>
      <ul>
        {people.map((p) => (
          <li key={p.id}>
            <Link href={`/people/${p.id}`}>{p.name}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
