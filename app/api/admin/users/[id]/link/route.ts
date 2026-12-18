import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createAuthToken } from "@/lib/account-tokens";

// Admin-only: make a single-use link for one account. Unclaimed accounts get
// an INVITE (sets email + password); claimed accounts get a RESET (sets a
// new password). Making a new link revokes any earlier unused one.
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/admin/users/[id]/link">,
) {
  const session = await getAdminSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await ctx.params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, passwordHash: true },
  });
  if (!user) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const kind = user.passwordHash ? "RESET" : "INVITE";
  const { token, expiresAt } = await createAuthToken(user.id, kind, session.user.id);
  // A reset link answers any pending "forgot password" request.
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordResetRequestedAt: null },
  });

  return NextResponse.json({ kind, path: `/claim/${token}`, expiresAt });
}
