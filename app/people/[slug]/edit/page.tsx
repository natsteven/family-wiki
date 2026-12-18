import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PersonForm } from "../../person-form";

export default async function EditPersonPage(
  props: PageProps<"/people/[slug]/edit">,
) {
  const { slug } = await props.params;
  const session = await auth();

  const person = await prisma.person.findUnique({
    where: { slug },
    include: {
      page: true,
      relationshipsAsA: { include: { personB: true } },
      relationshipsAsB: { include: { personA: true } },
    },
  });
  if (!person) {
    notFound();
  }

  const otherPeople = await prisma.person.findMany({
    where: { id: { not: person.id } },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  const relationLabels: Record<string, string> = {
    PARENT_OF: "Parent of",
    SPOUSE_OF: "Spouse of",
    EX_SPOUSE_OF: "Ex-spouse of",
  };

  const existingRelations = [
    ...person.relationshipsAsA.map((r) => ({
      id: r.id,
      type: r.type,
      label:
        r.type === "PARENT_OF"
          ? "Parent of"
          : relationLabels[r.type],
      otherPersonName: r.personB.name,
    })),
    ...person.relationshipsAsB.map((r) => ({
      id: r.id,
      type: r.type,
      label:
        r.type === "PARENT_OF"
          ? "Child of"
          : relationLabels[r.type],
      otherPersonName: r.personA.name,
    })),
  ];

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
      <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">Edit person</h1>
      <div className="mt-6">
        <PersonForm
          mode="edit"
          personId={person.id}
          initialName={person.name}
          initialResidence={person.residence ?? ""}
          initialNickname={person.nickname ?? ""}
          initialBirthPlace={person.birthPlace ?? ""}
          initialOwnWords={person.ownWords ?? ""}
          initialBirthDate={person.birthDate?.toISOString().slice(0, 10) ?? ""}
          initialDeathDate={person.deathDate?.toISOString().slice(0, 10) ?? ""}
          initialBodyMarkdown={person.page.bodyMarkdown}
          otherPeople={otherPeople}
          existingRelations={existingRelations}
          canDelete={session?.user?.role === "ADMIN"}
        />
      </div>
    </main>
  );
}
