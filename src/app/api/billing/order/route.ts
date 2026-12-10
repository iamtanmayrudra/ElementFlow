import { userFromRequest } from "@/services/auth/accounts";
import { errorJson, isSameOrigin } from "@/services/auth/http";
import { PRO_CURRENCY, PRO_PRICE_PAISE } from "@/services/billing/pro-plan";
import { PaymentsNotConfiguredError, createProOrder } from "@/services/billing/razorpay";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");

  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to upgrade.");
  if (user.plan === "pro") return errorJson(409, "You already have the Pro plan.");

  try {
    const order = await createProOrder(user.id);
    return Response.json({
      ok: true,
      keyId: order.keyId,
      orderId: order.orderId,
      amount: PRO_PRICE_PAISE,
      currency: PRO_CURRENCY,
      name: user.name,
      email: user.email,
    });
  } catch (error) {
    if (error instanceof PaymentsNotConfiguredError) {
      return errorJson(503, "Payments are not available yet.");
    }
    console.error("order creation failed", error);
    return errorJson(502, "Could not start the payment. Try again.");
  }
}
