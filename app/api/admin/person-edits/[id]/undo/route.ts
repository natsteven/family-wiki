import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { undoPersonEdit } from "@/lib/person-edits";

// Admin-only: put a field back to its value before this edit. The undo is
// itself logged, so it can be undone too.
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/admin/person-edits/[id]/undo">,
) {
  const session = await getAdminSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await ctx.params;
  const result = await undoPersonEdit(id, session.user.id);
  if (result === null) {
    return NextResponse.json({ error: "That change can't be undone." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, changed: result });
}
