import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

const BANNER_HIDE_MS = 30 * 24 * 60 * 60 * 1000;

// Welcome-flow progress for the signed-in user:
// - "dismiss": "Skip for now" (not finished; the reminder banner still shows)
// - "finish":  "I'm finished" (banner stops for good)
// - "hide-banner": close the reminder for 30 days
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const now = new Date();
  const data =
    body?.action === "dismiss"
      ? { onboardingDismissedAt: now }
      : body?.action === "finish"
        ? { onboardingFinishedAt: now }
        : body?.action === "hide-banner"
          ? { onboardingBannerHiddenUntil: new Date(now.getTime() + BANNER_HIDE_MS) }
          : null;
  if (!data) {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  await prisma.user.update({ where: { id: session.user.id }, data });
  return NextResponse.json({ ok: true });
}
