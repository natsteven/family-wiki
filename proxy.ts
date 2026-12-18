import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

// Everything requires a signed-in user except the login page, NextAuth's own
// endpoints, invite/reset links (the token in the link is the credential),
// and the forgot-password form, which only flags an account for an admin. Route handlers also check the session themselves, so a
// matcher mistake here doesn't expose data on its own.
function isPublic(pathname: string) {
  return (
    pathname === "/login" ||
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/claim/") ||
    pathname === "/api/account/redeem" ||
    pathname === "/forgot-password" ||
    pathname === "/api/account/forgot"
  );
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/login") {
    // Already signed in (e.g. a bookmark, or the back button): go on.
    const session = await auth();
    if (session?.user) {
      const next = request.nextUrl.searchParams.get("callbackUrl");
      const safe = next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
      return NextResponse.redirect(new URL(safe, request.url));
    }
    return NextResponse.next();
  }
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
  // Run on everything except build assets, the favicon, and the upload
  // endpoint. /_next/image is deliberately included so the image optimizer
  // isn't reachable logged out. The upload route is excluded because the
  // proxy buffers request bodies and cuts them off at 10 MB; that route
  // checks the session itself before reading the body.
  matcher: ["/((?!_next/static|favicon\\.ico|api/media/upload$).*)"],
};
