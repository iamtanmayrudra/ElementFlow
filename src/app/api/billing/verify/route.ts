import { getUserRepository, userFromRequest } from "@/services/auth/accounts";
import { errorJson, isSameOrigin, readJsonBody } from "@/services/auth/http";
import {
  checkProOrder,
  fetchOrder,
  PaymentsNotConfiguredError,
  razorpayKeys,
  verifyPaymentSignature,
} from "@/services/billing/razorpay";

/*
 * Called by the browser after Razorpay Checkout reports a payment. It turns Pro
 * on at once when the payment's signature and order check out, so the user does
 * not wait for the webhook. The webhook stays as the backstop for lost callbacks.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");

  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to upgrade.");
  if (user.plan === "pro") return Response.json({ ok: true, plan: "pro" });

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.status, body.message);
  const fields = (body.value ?? {}) as Record<string, unknown>;
  const orderId = typeof fields.razorpay_order_id === "string" ? fields.razorpay_order_id : "";
  const paymentId = typeof fields.razorpay_payment_id === "string" ? fields.razorpay_payment_id : "";
  const signature = typeof fields.razorpay_signature === "string" ? fields.razorpay_signature : "";
  if (!orderId || !paymentId || !signature) return errorJson(400, "Payment details are missing.");

  let keySecret: string;
  try {
    keySecret = razorpayKeys().keySecret;
  } catch (error) {
    if (error instanceof PaymentsNotConfiguredError) return errorJson(503, "Payments are not available yet.");
    throw error;
  }

  if (!verifyPaymentSignature({ orderId, paymentId, signature }, keySecret)) {
    return errorJson(400, "The payment could not be verified.");
  }

  let order;
  try {
    order = await fetchOrder(orderId);
  } catch (error) {
    console.error("order lookup failed", error);
    return errorJson(502, "Could not confirm the payment. Try again.");
  }
  if (!order) return errorJson(400, "The payment could not be verified.");

  const result = checkProOrder(order, user.id);
  if (result === "refused") return errorJson(400, "The payment could not be verified.");
  if (result === "pending") {
    // Razorpay has not marked the order paid yet; the webhook will finish it.
    return Response.json({ ok: false, plan: "free", pending: true }, { status: 202 });
  }

  await getUserRepository().update(user.id, { plan: "pro" });
  return Response.json({ ok: true, plan: "pro" });
}
