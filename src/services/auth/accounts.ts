import { resolveSessionSecret, verifySessionToken } from "./session";
import {
  createFileUserRepository,
  createPostgresUserRepository,
  toPublicUser,
  type PublicUser,
  type UserRepository,
} from "./user-store";

/*
 * Framework-free account access shared by routes, pages and the AI handler.
 * Nothing here imports from next, so it also runs under plain Vitest.
 */

export const SESSION_COOKIE = "compoforge_session";

let repository: UserRepository | null = null;

/** One repository per server process. */
export function getUserRepository(): UserRepository {
  if (process.env.NODE_ENV === "production" && !process.env.POSTGRES_URL) {
    throw new Error("POSTGRES_URL is required for production account storage.");
  }
  repository ??= process.env.POSTGRES_URL ? createPostgresUserRepository() : createFileUserRepository();
  return repository;
}

export function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}

/** The user a session token belongs to, or null. Verifies the signature. */
export async function userForSessionToken(
  token: string | undefined,
  repo: UserRepository = getUserRepository(),
): Promise<PublicUser | null> {
  const payload = verifySessionToken(token, resolveSessionSecret());
  if (!payload) return null;
  const user = await repo.findById(payload.sub);
  return user ? toPublicUser(user) : null;
}

/** The user making a request, from its Cookie header. */
export function userFromRequest(request: Request): Promise<PublicUser | null> {
  return userForSessionToken(readCookie(request.headers.get("cookie"), SESSION_COOKIE));
}
