import { getUserRepository } from "@/services/auth/accounts";
import { errorJson } from "@/services/auth/http";
import {
  PaymentsNotConfiguredError,
  parseOrderPaid,
  razorpayWebhookSecret,
  verifyWebhookSignature,
} from "@/services/billing/razorpay";

/*
 * Razorpay calls this server to confirm a payment. The Pro plan is granted here
 * after the signature over the raw body checks out. The browser's success
 * callback grants Pro too, but only after /api/billing/verify checks the
 * payment signature and the order; this webhook covers a lost callback.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  let secret: string;
  try {
    secret = razorpayWebhookSecret();
  } catch (error) {
    if (error instanceof PaymentsNotConfiguredError) return errorJson(503, "Not configured.");
    throw error;
  }

  const signature = request.headers.get("x-razorpay-signature");
  if (!verifyWebhookSignature(rawBody, signature, secret)) {
    return errorJson(400, "Invalid signature.");
  }

  let event: unknown;
  try {
    event = JSON.parse(rawBody) as unknown;
  } catch {
    return errorJson(400, "Invalid body.");
  }

  const paid = parseOrderPaid(event);
  if (paid) {
    // Granting Pro twice is harmless, so a retried webhook is safe.
    const updated = await getUserRepository().update(paid.userId, { plan: "pro" });
    if (!updated) console.error("paid order for an unknown account", paid.orderId);
  }
  return Response.json({ ok: true });
}
