import { AuthError, changePassword } from "@/services/auth/auth-service";
import { getUserRepository, userFromRequest } from "@/services/auth/accounts";
import { clientAddress, errorJson, isSameOrigin, readJsonBody } from "@/services/auth/http";
import { limits } from "@/services/auth/limits";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");

  const signedIn = await userFromRequest(request);
  if (!signedIn) return errorJson(401, "Sign in to change your password.");

  // Guessing the current password is a login attempt, so it shares the login limits.
  const decision = limits.loginAccount.check(signedIn.id);
  if (!decision.ok) {
    return errorJson(429, "Too many attempts. Try again later.", {
      "Retry-After": String(decision.retryAfterSeconds),
    });
  }
  const address = limits.loginAddress.check(clientAddress(request));
  if (!address.ok) {
    return errorJson(429, "Too many attempts. Try again later.", {
      "Retry-After": String(address.retryAfterSeconds),
    });
  }

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.status, body.message);

  try {
    await changePassword(getUserRepository(), signedIn.id, body.value);
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthError) {
      const status = error.code === "invalid_credentials" ? 401 : error.code === "not_found" ? 404 : 400;
      return errorJson(status, error.message);
    }
    console.error("password change failed", error);
    return errorJson(500, "Something went wrong. Try again.");
  }
}
