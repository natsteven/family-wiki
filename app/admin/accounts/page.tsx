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

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-8">
      <AdminTabs current="/admin/accounts" />
      <h1 className="text-2xl font-bold tracking-tight">Accounts</h1>
      <p className="mt-2 text-sm text-muted">
        {claimed} of {users.length} accounts claimed. Make a link and send it to
        the person yourself. Invite links last 14 days and reset links 2 days;
        making a new link cancels the old one.
      </p>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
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
                  <td className="py-2 pr-4">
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
                  <td className="py-2 pr-4 text-muted">
                    {isPlaceholderEmail(u.email) ? "—" : u.email}
                  </td>
                  <td className="py-2 pr-4">
                    {u.passwordHash ? "Active" : "Not claimed"}
                    {pending && (
                      <div className="text-xs text-muted">
                        {pending.kind === "INVITE" ? "Invite" : "Reset"} link sent,
                        expires {pending.expiresAt.toLocaleDateString()}
                      </div>
                    )}
                  </td>
                  <td className="py-2 pr-4 text-muted">
                    {u.lastLoginAt ? u.lastLoginAt.toLocaleDateString() : "Never"}
                  </td>
                  <td className="py-2 pr-4 text-muted">
                    {!u.person
                      ? "—"
                      : u.onboardingFinishedAt
                        ? u.onboardingFinishedAt.toLocaleDateString()
                        : "Not yet"}
                  </td>
                  <td className="py-2">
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
