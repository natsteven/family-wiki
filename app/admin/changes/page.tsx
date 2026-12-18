import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { FIELD_LABELS, type PersonEditField } from "@/lib/person-edits";
import { AdminTabs } from "../admin-tabs";
import { UndoButton } from "./undo-button";

const SOURCE_LABELS: Record<string, string> = {
  welcome: "welcome questions",
  edit: "edit form",
  undo: "undo",
};

function show(field: string, value: string | null) {
  if (value === null || value === "") return <span className="text-muted">(empty)</span>;
  if (field === "photoMediaId") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/api/media/${value}/thumbnail`} alt="" className="h-12 w-12 rounded object-cover" />
    );
  }
  return value.length > 300 ? `${value.slice(0, 300)}…` : value;
}

// Every change to a person's details or page text, newest first, with undo.
export default async function AdminChangesPage() {
  if (!(await getAdminSession())) notFound();

  const edits = await prisma.personEdit.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      person: { select: { name: true, slug: true } },
      editor: { select: { name: true } },
    },
  });

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-8">
      <AdminTabs current="/admin/changes" />
      <h1 className="text-2xl font-bold tracking-tight">Page changes</h1>
      <p className="mt-2 text-sm text-muted">
        The latest 200 changes to people&apos;s details and page text. Undo puts
        that one field back to what it was before the change.
      </p>
      {edits.length === 0 ? (
        <p className="mt-8 text-sm text-muted">No changes yet.</p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="stack-table w-full text-left text-sm">
            <thead className="border-b border-border text-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">When</th>
                <th className="py-2 pr-4 font-medium">Page</th>
                <th className="py-2 pr-4 font-medium">Field</th>
                <th className="py-2 pr-4 font-medium">Before</th>
                <th className="py-2 pr-4 font-medium">After</th>
                <th className="py-2 pr-4 font-medium">By</th>
                <th className="py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {edits.map((e) => (
                <tr key={e.id} className="border-b border-border align-top">
                  <td className="whitespace-nowrap py-2 pr-4 text-muted">{e.createdAt.toLocaleString()}</td>
                  <td data-label="Page" className="py-2 pr-4">
                    <Link href={`/people/${e.person.slug}`} className="hover:underline">
                      {e.person.name}
                    </Link>
                  </td>
                  <td data-label="Field" className="py-2 pr-4">{FIELD_LABELS[e.field as PersonEditField] ?? e.field}</td>
                  <td data-label="Before" className="max-w-xs whitespace-pre-line break-words py-2 pr-4">{show(e.field, e.oldValue)}</td>
                  <td data-label="After" className="max-w-xs whitespace-pre-line break-words py-2 pr-4">{show(e.field, e.newValue)}</td>
                  <td data-label="By" className="py-2 pr-4 text-muted">
                    {e.editor?.name ?? "Deleted user"}
                    <div className="text-xs">via {SOURCE_LABELS[e.source] ?? e.source}</div>
                  </td>
                  <td className="pt-2 md:py-2">
                    <UndoButton editId={e.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
