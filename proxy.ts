import { NextRequest, NextResponse } from "next/server";
import { devSurfacesEnabled, isDevOnlyPath } from "@/lib/dev-surfaces";

/**
 * Production guard for development-only surfaces (/dev/*, /api/dev/*): they answer 404 before any
 * route code runs, so neither visitors nor crawlers can trigger their paid AI calls. Untouched in
 * local development.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (devSurfacesEnabled() || !isDevOnlyPath(pathname)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Not found." }, { status: 404 });
  // Any unknown path renders the app's normal 404 page.
  return NextResponse.rewrite(new URL("/_not-found", request.url), { status: 404 });
}

export const config = {
  matcher: ["/dev", "/dev/:path*", "/api/dev", "/api/dev/:path*"],
};
