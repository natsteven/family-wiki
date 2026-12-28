import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { describeLinkChange, linkPeople } from "@/lib/family-links";
import { AdminTabs } from "../admin-tabs";
import { DecideButtons } from "./decide-buttons";

// Requests to change family links, then the latest changes.
export default async function AdminFamilyLinksPage() {
  if (!(await getAdminSession())) notFound();

  const include = {
    ...linkPeople,
    requestedBy: { select: { name: true } },
    decidedBy: { select: { name: true } },
  };
  const [pending, decided] = await Promise.all([
    prisma.familyLinkChange.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include,
    }),
    prisma.familyLinkChange.findMany({
      where: { status: { not: "PENDING" } },
      orderBy: { decidedAt: "desc" },
      take: 100,
      include,
    }),
  ]);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-8">
      <AdminTabs current="/admin/family-links" />
      <h1 className="text-2xl font-bold tracking-tight">Family links</h1>
      <p className="mt-2 text-sm text-muted">
        Links decide who counts as immediate and extended family, so approving
        one can change who sees photos and pages.
      </p>

      <h2 className="mt-8 font-medium">Waiting for you</h2>
      {pending.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Nothing to check.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {pending.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent bg-accent-soft p-4 text-sm"
            >
              <div className="min-w-0">
                <p className="font-medium">{describeLinkChange(c)}</p>
                <p className="mt-0.5 text-muted">
                  {c.requestedBy?.name ?? "Deleted user"}, {c.createdAt.toLocaleString()}
                </p>
              </div>
              <DecideButtons id={c.id} />
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 font-medium">Latest changes</h2>
      {decided.length === 0 ? (
        <p className="mt-2 text-sm text-muted">No changes yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border border-y border-border text-sm">
          {decided.map((c) => (
            <li key={c.id} className="py-3">
              <p>
                {describeLinkChange(c)}
                {c.status === "DECLINED" && <span className="text-muted"> (declined)</span>}
              </p>
              <p className="mt-0.5 text-muted">
                {c.decidedAt?.toLocaleString()} by {c.decidedBy?.name ?? "Deleted user"}
                {c.requestedById !== c.decidedById &&
                  `, asked for by ${c.requestedBy?.name ?? "a deleted user"}`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
