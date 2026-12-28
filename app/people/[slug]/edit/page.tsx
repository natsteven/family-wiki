import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { pageWhere, requireViewer } from "@/lib/access";
import { prisma } from "@/lib/db";
import { describeLinkChange, linkPeople } from "@/lib/family-links";
import { PersonForm } from "../../person-form";

export default async function EditPersonPage(
  props: PageProps<"/people/[slug]/edit">,
) {
  const { slug } = await props.params;
  const touring = (await props.searchParams).tour === "edit";
  const session = await auth();

  const viewer = await requireViewer();
  // Nobody edits what they can't see.
  const person = await prisma.person.findFirst({
    where: { slug, page: { is: pageWhere(viewer) } },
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

  const pending = await prisma.familyLinkChange.findMany({
    where: { status: "PENDING", OR: [{ personAId: person.id }, { personBId: person.id }] },
    orderBy: { createdAt: "asc" },
    include: linkPeople,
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
      {touring && (
        <div className="mt-5 rounded-xl border border-accent bg-accent-soft p-5 text-[15px] leading-6">
          <h2 className="font-serif text-xl font-medium">Now try changing something</h2>
          <p className="mt-2">
            Change something small, like where you live, or add a line to the
            story in &ldquo;Page content&rdquo;. Then press the highlighted
            <strong> Save</strong> button at the bottom.
          </p>
          <p className="mt-2 text-muted">
            Changes show up straight away. Nothing is lost: every change is
            kept, and can be put back.
          </p>
          <Link href="/" className="mt-3 inline-block text-sm text-muted underline-offset-4 hover:underline">
            Stop the walkthrough
          </Link>
        </div>
      )}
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
          pendingLinks={pending.map((c) => ({ id: c.id, text: describeLinkChange(c) }))}
          canEditLinks={viewer.isAdmin}
          canDelete={session?.user?.role === "ADMIN"}
          walkthrough={touring}
        />
      </div>
    </main>
  );
}
