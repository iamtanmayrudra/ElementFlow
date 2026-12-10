import { getUserRepository, userFromRequest } from "@/services/auth/accounts";
import { errorJson, isSameOrigin, readJsonBody } from "@/services/auth/http";
import { checkTestCard, devPaymentsEnabled } from "@/services/billing/dev-payments";

/*
 * Test-mode purchase for local development. It grants Pro only for the test
 * card, and it does not exist outside development (404 everywhere else).
 */
export async function POST(request: Request) {
  if (!devPaymentsEnabled()) return errorJson(404, "Not found.");
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");

  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to upgrade.");
  if (user.plan === "pro") return errorJson(409, "You already have the Pro plan.");

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.status, body.message);
  const fields = (body.value ?? {}) as Record<string, unknown>;

  const check = checkTestCard({
    cardNumber: String(fields.cardNumber ?? ""),
    expiry: String(fields.expiry ?? ""),
    cvc: String(fields.cvc ?? ""),
  });
  if (!check.ok) return errorJson(402, check.message);

  await getUserRepository().update(user.id, { plan: "pro" });
  return Response.json({ ok: true, plan: "pro" });
}
