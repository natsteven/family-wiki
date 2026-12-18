import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import {
  hashToken,
  isPlaceholderEmail,
  passwordProblem,
} from "@/lib/account-tokens";
import { clientIp, hit, isLimited } from "@/lib/rate-limit";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS_PER_IP = 10;

// Public (listed in proxy.ts isPublic): redeem an invite or reset link.
// The token itself is the credential.
export async function POST(request: Request) {
  const ipKey = `redeem:ip:${clientIp(request.headers)}`;
  if (isLimited(ipKey, MAX_ATTEMPTS_PER_IP)) {
    return NextResponse.json(
      { error: "Too many attempts. Try again later." },
      { status: 429 },
    );
  }
  hit(ipKey, WINDOW_MS);

  const body = await request.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token : "";
  const password = body?.password;

  const problem = passwordProblem(password);
  if (problem) {
    return NextResponse.json({ error: problem }, { status: 400 });
  }

  const record = await prisma.authToken.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!record || record.usedAt || record.expiresAt <= new Date()) {
    return NextResponse.json(
      { error: "This link is invalid or has expired. Ask for a new one." },
      { status: 400 },
    );
  }

  let email: string | null = null;
  if (record.kind === "INVITE") {
    const inviteEmail: string =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    email = inviteEmail;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail) || isPlaceholderEmail(inviteEmail)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    const taken = await prisma.user.findUnique({ where: { email: inviteEmail } });
    if (taken && taken.id !== record.userId) {
      return NextResponse.json(
        { error: "That email is already used by another account." },
        { status: 400 },
      );
    }
  }

  const passwordHash = await bcrypt.hash(password as string, 12);

  const user = await prisma.$transaction(async (tx) => {
    // Claim the token atomically so a link can't be used twice.
    const claimed = await tx.authToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) return null;
    return tx.user.update({
      where: { id: record.userId },
      data: {
        passwordHash,
        sessionVersion: { increment: 1 },
        passwordResetRequestedAt: null,
        ...(email ? { email } : {}),
      },
      select: { email: true },
    });
  });

  if (!user) {
    return NextResponse.json(
      { error: "This link has already been used." },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, email: user.email });
}
