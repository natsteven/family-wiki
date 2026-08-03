import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { PersonForm } from "../../person-form";

export default async function EditPersonPage(
  props: PageProps<"/people/[id]/edit">,
) {
  const { id } = await props.params;

  const person = await prisma.person.findUnique({ where: { id } });
  if (!person) {
    notFound();
  }

  const otherPeople = await prisma.person.findMany({
    where: { id: { not: id } },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-8">
      <h1 className="text-2xl font-bold tracking-tight">Edit person</h1>
      <div className="mt-6">
        <PersonForm
          mode="edit"
          personId={person.id}
          initialName={person.name}
          initialBio={person.bio ?? ""}
          initialResidence={person.residence ?? ""}
          initialBirthDate={person.birthDate?.toISOString().slice(0, 10) ?? ""}
          initialDeathDate={person.deathDate?.toISOString().slice(0, 10) ?? ""}
          otherPeople={otherPeople}
        />
      </div>
    </main>
  );
}
