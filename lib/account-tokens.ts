import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";
import type { AuthTokenKind } from "@/app/generated/prisma/client";

export const MIN_PASSWORD_LENGTH = 10;

const TTL_MS: Record<AuthTokenKind, number> = {
  INVITE: 14 * 24 * 60 * 60 * 1000,
  RESET: 2 * 24 * 60 * 60 * 1000,
};

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Returns an error message, or null if the password is acceptable. */
export function passwordProblem(password: unknown): string | null {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password.length > 200) {
    return "Password is too long.";
  }
  return null;
}

export function isPlaceholderEmail(email: string): boolean {
  return email.endsWith("@placeholder.local");
}

/**
 * Create a single-use link token for `userId`. Any earlier unused tokens for
 * that user are revoked, so only the newest link works. Returns the raw
 * token; only its hash is stored.
 */
export async function createAuthToken(
  userId: string,
  kind: AuthTokenKind,
  createdById: string,
) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TTL_MS[kind]);

  await prisma.$transaction([
    prisma.authToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.authToken.create({
      data: { tokenHash: hashToken(token), kind, userId, createdById, expiresAt },
    }),
  ]);

  return { token, expiresAt };
}

/** Look up a token that is unused and unexpired, with its user. */
export async function findUsableToken(token: string) {
  const record = await prisma.authToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!record || record.usedAt || record.expiresAt <= new Date()) return null;
  return record;
}
