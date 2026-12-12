import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/db";

const STATUSES = ["NEW", "ROUTED", "CLOSED"] as const;

// Admin-only: change a feedback item's status.
export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/admin/feedback/[id]">,
) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  if (!STATUSES.includes(body?.status)) {
    return NextResponse.json({ error: "Unknown status" }, { status: 400 });
  }

  const existing = await prisma.feedback.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.feedback.update({
    where: { id },
    data: {
      status: body.status,
      routedAt: body.status === "ROUTED" ? new Date() : existing.routedAt,
    },
  });
  return NextResponse.json({ ok: true });
}
