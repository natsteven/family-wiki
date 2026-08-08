import { NextRequest } from "next/server";
import { handlers } from "@/lib/auth";

// next dev/start don't rewrite NextRequest#url's origin based on
// X-Forwarded-Host/Proto, so behind a reverse proxy (e.g. a Cloudflare
// Tunnel) Auth.js computes callback/csrf URLs against the server's own
// bind address instead of the public origin. Rebuild the URL from the
// forwarded headers before handing off.
function withForwardedOrigin(request: NextRequest): NextRequest {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (!forwardedHost || !forwardedProto) {
    return request;
  }

  const url = new URL(request.url);
  if (url.host === forwardedHost && url.protocol === `${forwardedProto}:`) {
    return request;
  }

  url.protocol = `${forwardedProto}:`;
  url.host = forwardedHost;
  url.port = "";
  return new NextRequest(url, request);
}

export async function GET(request: NextRequest) {
  return handlers.GET(withForwardedOrigin(request));
}

export async function POST(request: NextRequest) {
  return handlers.POST(withForwardedOrigin(request));
}
