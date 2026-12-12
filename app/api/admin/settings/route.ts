import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SETTING_FEATURED_PERSON, setSetting } from "@/lib/settings";

// Admin-only: site settings. Currently just which Person page the welcome
// flow shows as its example ("" or null clears it).
export async function PUT(request: Request) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const featured = body?.featuredPersonId;
  if (featured !== null && featured !== "" && typeof featured !== "string") {
    return NextResponse.json({ error: "Invalid value" }, { status: 400 });
  }
  if (featured) {
    const person = await prisma.person.findUnique({ where: { id: featured } });
    if (!person) {
      return NextResponse.json({ error: "No such person" }, { status: 400 });
    }
  }

  await setSetting(SETTING_FEATURED_PERSON, featured || null);
  return NextResponse.json({ ok: true });
}
