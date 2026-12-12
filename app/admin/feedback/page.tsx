import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminTabs } from "../admin-tabs";
import { StatusSelect } from "./status-select";

const CATEGORY_LABELS = {
  BUG: "Bug",
  FEATURE_REQUEST: "Feature request",
  GENERAL: "General message",
} as const;

export default async function AdminFeedbackPage(props: PageProps<"/admin/feedback">) {
  if (!(await getAdminSession())) notFound();
  const { show } = await props.searchParams;
  const showAll = show === "all";

  const items = await prisma.feedback.findMany({
    where: showAll ? {} : { status: { not: "CLOSED" } },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { user: { select: { name: true, person: { select: { slug: true } } } } },
  });

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-8">
      <AdminTabs current="/admin/feedback" />
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Questions &amp; reports</h1>
        <Link
          href={showAll ? "/admin/feedback" : "/admin/feedback?show=all"}
          className="text-sm text-accent hover:underline"
        >
          {showAll ? "Hide closed" : "Show closed too"}
        </Link>
      </div>
      <p className="mt-2 text-sm text-muted">
        From the &ldquo;Ask a question / report a concern&rdquo; button. New items
        stay <em>New</em> until they&apos;re routed somewhere or closed.
      </p>
      {items.length === 0 ? (
        <p className="mt-8 text-sm text-muted">Nothing here.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {items.map((f) => (
            <li key={f.id} className="rounded-lg border border-border bg-card p-4 text-sm">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
                <span className="rounded bg-background px-2 py-0.5 font-medium text-foreground">
                  {CATEGORY_LABELS[f.category]}
                </span>
                <span>
                  {f.user?.person ? (
                    <Link href={`/people/${f.user.person.slug}`} className="hover:underline">
                      {f.user.name}
                    </Link>
                  ) : (
                    (f.user?.name ?? "Deleted user")
                  )}
                </span>
                <span>{f.createdAt.toLocaleString()}</span>
                {f.pagePath && (
                  <Link href={f.pagePath} className="font-mono text-xs hover:underline">
                    {f.pagePath}
                  </Link>
                )}
                <span className="ml-auto">
                  <StatusSelect id={f.id} status={f.status} />
                </span>
              </div>
              <p className="mt-2 whitespace-pre-line text-[15px]">{f.message}</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
