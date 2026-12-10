import { AuthError, updateProfile } from "@/services/auth/auth-service";
import { getUserRepository, userFromRequest } from "@/services/auth/accounts";
import { errorJson, isSameOrigin, readJsonBody } from "@/services/auth/http";

export async function PATCH(request: Request) {
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");

  const signedIn = await userFromRequest(request);
  if (!signedIn) return errorJson(401, "Sign in to update your profile.");

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.status, body.message);

  try {
    const user = await updateProfile(getUserRepository(), signedIn.id, body.value);
    return Response.json({ ok: true, user });
  } catch (error) {
    if (error instanceof AuthError) {
      return errorJson(error.code === "not_found" ? 404 : 400, error.message);
    }
    console.error("profile update failed", error);
    return errorJson(500, "Something went wrong. Try again.");
  }
}
