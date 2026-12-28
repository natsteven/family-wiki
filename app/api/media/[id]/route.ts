import { NextResponse } from "next/server";
import { getViewer, findVisibleMedia } from "@/lib/access";
import { prisma } from "@/lib/db";

export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/media/[id]">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!(await findVisibleMedia(viewer, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const body = await request.json();
  if (typeof body.title !== "string") {
    return NextResponse.json({ error: "title is required" }, { status: 400 });
  }
  const title = body.title.trim().length > 0 ? body.title.trim() : null;

  const media = await prisma.media.update({
    where: { id },
    data: { title },
  });

  return NextResponse.json(media);
}
