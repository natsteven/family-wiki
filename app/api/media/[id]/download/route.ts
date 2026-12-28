import { NextResponse } from "next/server";
import { getViewer, findVisibleMedia } from "@/lib/access";
import { mediaFilePath } from "@/lib/storage";
import { serveFile } from "@/lib/serve-file";

export async function GET(
  request: Request,
  ctx: RouteContext<"/api/media/[id]/download">,
) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const media = await findVisibleMedia(viewer, id);
  if (!media) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return serveFile(request, mediaFilePath(media.storedPath), {
    "Content-Type": media.mimeType,
    "Content-Disposition": `attachment; filename="${encodeURIComponent(media.filename)}"`,
  });
}
