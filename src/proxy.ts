/**
 * Route guard (Next.js 16 "proxy" convention, formerly middleware) —
 * PROJECT_PLAN.md §5.2/§9.
 * • /admin/**        → unauthenticated users are redirected to /admin/login
 * • /api/admin/**    → unauthenticated requests get 401 JSON (login stays public)
 * Fine-grained role checks happen server-side in each handler via requireRole().
 */
import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);

  // Admin API: login is the only public endpoint.
  if (pathname.startsWith("/api/admin")) {
    if (pathname === "/api/admin/login") return NextResponse.next();
    if (!session) {
      return NextResponse.json({ error: "অনুমতি নেই — আগে লগইন করুন।" }, { status: 401 });
    }
    return NextResponse.next();
  }

  // Already-authenticated users skip the login page.
  if (pathname === "/admin/login") {
    if (session) return NextResponse.redirect(new URL("/admin", req.url));
    return NextResponse.next();
  }

  // Admin pages.
  if (!session) {
    const url = new URL("/admin/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export default proxy;

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
