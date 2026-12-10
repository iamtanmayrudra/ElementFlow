import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection, type NextResponse } from "next/server";
import { SESSION_COOKIE, userForSessionToken } from "./accounts";
import { SESSION_MAX_AGE_SECONDS } from "./session";
import type { PublicUser } from "./user-store";

export { SESSION_COOKIE, getUserRepository } from "./accounts";

const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE, token, { ...cookieBase, maxAge: SESSION_MAX_AGE_SECONDS });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, "", { ...cookieBase, maxAge: 0 });
}

/**
 * The signed-in user for this request, or null. Cached per request so the
 * layouts and the page share one lookup.
 */
export const getCurrentUser = cache(async (): Promise<PublicUser | null> => {
  // Token expiry compares against the clock, so this must run at request time.
  await connection();
  const jar = await cookies();
  return userForSessionToken(jar.get(SESSION_COOKIE)?.value);
});

/** For server layouts and pages that need a signed-in user. */
export async function requireUser(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
