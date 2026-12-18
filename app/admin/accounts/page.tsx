import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isPlaceholderEmail } from "@/lib/account-tokens";
import { LinkButton } from "./link-button";
import { AdminTabs } from "../admin-tabs";

export default async function AdminAccountsPage() {
  if (!(await getAdminSession())) notFound();

  const now = new Date();
  const users = await prisma.user.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      passwordHash: true,
      lastLoginAt: true,
      passwordResetRequestedAt: true,
      onboardingFinishedAt: true,
      person: { select: { slug: true } },
      authTokens: {
        where: { usedAt: null, expiresAt: { gt: now } },
        select: { kind: true, expiresAt: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  const claimed = users.filter((u) => u.passwordHash).length;
  const resetRequests = users
    .filter((u) => u.passwordResetRequestedAt)
    .sort(
      (a, b) =>
        b.passwordResetRequestedAt!.getTime() - a.passwordResetRequestedAt!.getTime(),
    );

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-8">
      <AdminTabs current="/admin/accounts" />
      <h1 className="text-2xl font-bold tracking-tight">Accounts</h1>
      <p className="mt-2 text-sm text-muted">
        {claimed} of {users.length} accounts claimed. Make a link and send it to
        the person yourself. Invite links last 14 days and reset links 2 days;
        making a new link cancels the old one.
      </p>
      {resetRequests.length > 0 && (
        <section className="mt-6 rounded-lg border border-accent bg-accent-soft p-4">
          <h2 className="font-medium">
            {resetRequests.length === 1
              ? "1 person asked for a password reset"
              : `${resetRequests.length} people asked for a password reset`}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Make a reset link and send it to them. Making the link clears the request.
          </p>
          <ul className="mt-3 space-y-3">
            {resetRequests.map((u) => (
              <li key={u.id} className="flex flex-wrap items-start justify-between gap-3 text-sm">
                <div>
                  <div className="font-medium">{u.name}</div>
                  <div className="text-muted">
                    {u.email} · asked {u.passwordResetRequestedAt!.toLocaleString()}
                  </div>
                </div>
                <LinkButton userId={u.id} label="Make reset link" />
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mt-6 overflow-x-auto">
        <table className="stack-table w-full text-left text-sm">
          <thead className="border-b border-border text-muted">
            <tr>
              <th className="py-2 pr-4 font-medium">Name</th>
              <th className="py-2 pr-4 font-medium">Email</th>
              <th className="py-2 pr-4 font-medium">Status</th>
              <th className="py-2 pr-4 font-medium">Last signed in</th>
              <th className="py-2 pr-4 font-medium">Finished welcome</th>
              <th className="py-2 font-medium">Link</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const pending = u.authTokens[0];
              return (
                <tr key={u.id} className="border-b border-border align-top">
                  <td className="py-2 pr-4 font-medium md:font-normal">
                    {u.person ? (
                      <a href={`/people/${u.person.slug}`} className="hover:underline">
                        {u.name}
                      </a>
                    ) : (
                      u.name
                    )}
                    {u.role === "ADMIN" && (
                      <span className="ml-2 text-xs text-muted">admin</span>
                    )}
                  </td>
                  <td data-label="Email" className="py-2 pr-4 text-muted">
                    {isPlaceholderEmail(u.email) ? "—" : u.email}
                  </td>
                  <td data-label="Status" className="py-2 pr-4">
                    {u.passwordHash ? "Active" : "Not claimed"}
                    {u.passwordResetRequestedAt && (
                      <div className="text-xs font-medium text-accent">
                        Asked for a reset
                      </div>
                    )}
                    {pending && (
                      <div className="text-xs text-muted">
                        {pending.kind === "INVITE" ? "Invite" : "Reset"} link sent,
                        expires {pending.expiresAt.toLocaleDateString()}
                      </div>
                    )}
                  </td>
                  <td data-label="Last signed in" className="py-2 pr-4 text-muted">
                    {u.lastLoginAt ? u.lastLoginAt.toLocaleDateString() : "Never"}
                  </td>
                  <td data-label="Finished welcome" className="py-2 pr-4 text-muted">
                    {!u.person
                      ? "—"
                      : u.onboardingFinishedAt
                        ? u.onboardingFinishedAt.toLocaleDateString()
                        : "Not yet"}
                  </td>
                  <td className="pt-2 md:py-2">
                    <LinkButton
                      userId={u.id}
                      label={u.passwordHash ? "Make reset link" : "Make invite link"}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
