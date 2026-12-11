import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/services/auth/accounts";
import { resolveSessionSecret, verifySessionToken } from "@/services/auth/session";

/*
 * Gate for protected pages. It verifies the session signature (no database
 * lookup), so a forged or expired cookie is redirected here, before any
 * prerendered page shell is served. The layouts and the AI handlers still
 * confirm the account exists before showing data.
 */

const PROTECTED = [
  "/dashboard",
  "/projects",
  "/components",
  "/assets",
  "/plan",
  "/templates",
  "/settings",
  "/profile",
  "/editor",
];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const protectedPath = PROTECTED.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (!protectedPath) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (verifySessionToken(token, resolveSessionSecret())) {
    return NextResponse.next();
  }

  const login = new URL("/login", request.url);
  login.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/projects/:path*",
    "/components/:path*",
    "/assets/:path*",
    "/plan/:path*",
    "/templates/:path*",
    "/settings/:path*",
    "/profile/:path*",
    "/editor/:path*",
  ],
};
