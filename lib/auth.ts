import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { clear, clientIp, hit, isLimited } from "@/lib/rate-limit";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES_PER_EMAIL = 5;
const MAX_FAILURES_PER_IP = 20;

// Compared against when the account doesn't exist or isn't claimed, so a
// failed login takes about as long either way.
let dummyHash: Promise<string> | null = null;
function getDummyHash() {
  dummyHash ??= bcrypt.hash("not-a-real-password", 12);
  return dummyHash;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  trustHost: true,
  // The production server is only reached through the Cloudflare Tunnel
  // (https), but it sees plain http on 127.0.0.1. Left to guess, Auth.js sets
  // "__Secure-" cookies from the auth route (which rebuilds the https origin
  // from forwarded headers) but looks for unprefixed ones in proxy.ts, so
  // every page bounced back to /login after signing in. Fix the choice here.
  // `next dev` stays on plain cookies so http LAN/Tailscale access works.
  useSecureCookies: process.env.NODE_ENV === "production",
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials, request) => {
        const rawEmail = credentials?.email;
        const password = credentials?.password;
        if (typeof rawEmail !== "string" || typeof password !== "string") {
          return null;
        }
        const email = rawEmail.trim().toLowerCase();

        const ipKey = `login:ip:${clientIp(request.headers)}`;
        const emailKey = `login:email:${email}`;
        if (
          isLimited(ipKey, MAX_FAILURES_PER_IP) ||
          isLimited(emailKey, MAX_FAILURES_PER_EMAIL)
        ) {
          return null;
        }

        const user = await prisma.user.findUnique({ where: { email } });
        const valid = await bcrypt.compare(
          password,
          user?.passwordHash ?? (await getDummyHash()),
        );
        if (!user || !user.passwordHash || !valid) {
          hit(ipKey, LOGIN_WINDOW_MS);
          hit(emailKey, LOGIN_WINDOW_MS);
          return null;
        }

        clear(emailKey);
        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user) {
        const u = user as { role?: string; sessionVersion?: number };
        token.role = u.role;
        token.sv = u.sessionVersion;
        return token;
      }

      // Re-check the account on every request so a password change/reset,
      // role change or deleted account takes effect immediately. Returning
      // null clears the session cookie.
      if (!token.sub) return null;
      const current = await prisma.user.findUnique({
        where: { id: token.sub },
        select: {
          name: true,
          email: true,
          role: true,
          sessionVersion: true,
          passwordHash: true,
          person: { select: { slug: true } },
        },
      });
      if (!current || !current.passwordHash || current.sessionVersion !== token.sv) {
        return null;
      }
      token.role = current.role;
      token.name = current.name;
      token.email = current.email;
      token.personSlug = current.person?.slug;
      return token;
    },
    session: async ({ session, token }) => {
      if (session.user) {
        (session.user as { role?: string }).role = token.role as string | undefined;
        (session.user as { id?: string }).id = token.sub;
        (session.user as { personSlug?: string }).personSlug = token.personSlug as string | undefined;
      }
      return session;
    },
  },
});

/** The signed-in user if they're an admin, otherwise null. */
export async function getAdminSession() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") return null;
  return session;
}
