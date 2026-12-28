import { NextResponse } from "next/server";
import { getViewer, findVisibleMedia } from "@/lib/access";
import { RotateError, rotateMedia } from "@/lib/rotate-media";
import { parseRotation } from "@/lib/storage";

// Body: { degrees: 90 | 180 | 270 }, clockwise.
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/media/[id]/rotate">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!(await findVisibleMedia(viewer, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const body = await request.json().catch(() => ({}));
  const degrees = parseRotation(body.degrees);
  if (!degrees) {
    return NextResponse.json(
      { error: "degrees must be 90, 180 or 270" },
      { status: 400 },
    );
  }

  try {
    await rotateMedia(id, degrees);
  } catch (err) {
    if (err instanceof RotateError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }

  return NextResponse.json({ ok: true });
}
