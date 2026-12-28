import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { decideLinkChange, LinkError } from "@/lib/family-links";

// Admin-only: approve or decline a requested family link change.
// Body: { approve: boolean }.
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/admin/family-links/[id]">,
) {
  const session = await getAdminSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  if (typeof body?.approve !== "boolean") {
    return NextResponse.json({ error: "approve must be true or false" }, { status: 400 });
  }
  try {
    await decideLinkChange(id, session.user.id, body.approve);
  } catch (err) {
    if (err instanceof LinkError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
  return NextResponse.json({ ok: true });
}
