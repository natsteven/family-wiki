import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isPlaceholderEmail } from "@/lib/account-tokens";
import { clientIp, hit, isLimited } from "@/lib/rate-limit";

const IP_WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_IP = 5;
const EMAIL_WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_EMAIL = 3;

// Public (listed in proxy.ts isPublic): ask for a password reset. There's no
// mail server, so this only flags the account; an admin sees the request on
// /admin/accounts and sends a reset link themselves. The answer is the same
// whether or not the email has an account, so it can't be used to find out
// who's registered.
export async function POST(request: Request) {
  const ipKey = `forgot:ip:${clientIp(request.headers)}`;
  if (isLimited(ipKey, MAX_PER_IP)) {
    return NextResponse.json(
      { error: "Too many requests. Try again later." },
      { status: 429 },
    );
  }
  hit(ipKey, IP_WINDOW_MS);

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const emailKey = `forgot:email:${email}`;
  if (!isLimited(emailKey, MAX_PER_EMAIL) && !isPlaceholderEmail(email)) {
    hit(emailKey, EMAIL_WINDOW_MS);
    // Only claimed accounts can be reset; unclaimed ones need an invite.
    await prisma.user.updateMany({
      where: { email, passwordHash: { not: null } },
      data: { passwordResetRequestedAt: new Date() },
    });
  }

  return NextResponse.json({ ok: true });
}
