import { NextResponse } from "next/server";
import { AuthError, loginUser, parseLoginInput } from "@/services/auth/auth-service";
import { getUserRepository } from "@/services/auth/accounts";
import { setSessionCookie } from "@/services/auth/current-user";
import { clientAddress, errorJson, isSameOrigin, readJsonBody } from "@/services/auth/http";
import { limits } from "@/services/auth/limits";
import { createSessionToken, resolveSessionSecret } from "@/services/auth/session";

export const runtime = "nodejs";

function tooMany(retryAfterSeconds: number): NextResponse {
  return errorJson(429, "Too many sign-in attempts. Try again later.", {
    "Retry-After": String(retryAfterSeconds),
  });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");

  const addressDecision = limits.loginAddress.check(clientAddress(request));
  if (!addressDecision.ok) return tooMany(addressDecision.retryAfterSeconds);

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.status, body.message);

  let email: string;
  try {
    email = parseLoginInput(body.value).email;
  } catch (error) {
    if (error instanceof AuthError) return errorJson(400, error.message);
    throw error;
  }

  const accountDecision = limits.loginAccount.check(email);
  if (!accountDecision.ok) return tooMany(accountDecision.retryAfterSeconds);

  try {
    const sessionSecret = resolveSessionSecret();
    const user = await loginUser(getUserRepository(), body.value);
    const token = createSessionToken(user.id, sessionSecret);
    const response = NextResponse.json({ ok: true, user });
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    if (error instanceof AuthError) return errorJson(401, error.message);
    if (error instanceof Error && /COMPOFORGE_SESSION_SECRET|POSTGRES_URL/.test(error.message)) {
      console.error("auth configuration error", error);
      return errorJson(503, "Authentication storage is not configured on this deployment.");
    }
    console.error("login failed", error);
    return errorJson(500, "Something went wrong. Try again.");
  }
}
