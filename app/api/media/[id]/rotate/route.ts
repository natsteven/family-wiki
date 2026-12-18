import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { RotateError, rotateMedia } from "@/lib/rotate-media";
import { parseRotation } from "@/lib/storage";

// Body: { degrees: 90 | 180 | 270 }, clockwise.
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/media/[id]/rotate">,
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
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
