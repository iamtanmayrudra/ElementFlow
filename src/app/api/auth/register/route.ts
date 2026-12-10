import { NextResponse } from "next/server";
import { AuthError, registerUser } from "@/services/auth/auth-service";
import { createSessionToken, resolveSessionSecret } from "@/services/auth/session";
import { getUserRepository } from "@/services/auth/accounts";
import { setSessionCookie } from "@/services/auth/current-user";
import { clientAddress, errorJson, isSameOrigin, readJsonBody } from "@/services/auth/http";
import { limits } from "@/services/auth/limits";
import { DuplicateEmailError } from "@/services/auth/user-store";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");

  const decision = limits.register.check(clientAddress(request));
  if (!decision.ok) {
    return errorJson(429, "Too many sign-ups from this address. Try again later.", {
      "Retry-After": String(decision.retryAfterSeconds),
    });
  }

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.status, body.message);

  try {
    const user = await registerUser(getUserRepository(), body.value);
    const token = createSessionToken(user.id, resolveSessionSecret());
    const response = NextResponse.json({ ok: true, user }, { status: 201 });
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    if (error instanceof AuthError) {
      const status = error.code === "email_taken" ? 409 : 400;
      return errorJson(status, error.message);
    }
    if (error instanceof DuplicateEmailError) {
      return errorJson(409, "An account with this email already exists.");
    }
    console.error("register failed", error);
    return errorJson(500, "Something went wrong. Try again.");
  }
}
