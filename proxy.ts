import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

// Everything requires a signed-in user except the login page, NextAuth's own
// endpoints, and invite/reset links (the token in the link is the
// credential). Route handlers also check the session themselves, so a
// matcher mistake here doesn't expose data on its own.
function isPublic(pathname: string) {
  return (
    pathname === "/login" ||
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/claim/") ||
    pathname === "/api/account/redeem"
  );
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isPublic(pathname)) return NextResponse.next();

  const session = await auth();
  if (session?.user) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("callbackUrl", pathname + search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Run on everything except build assets and the favicon. /_next/image is
  // deliberately included so the image optimizer isn't reachable logged out.
  matcher: ["/((?!_next/static|favicon\\.ico).*)"],
};
