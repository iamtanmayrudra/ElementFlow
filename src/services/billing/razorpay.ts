import { createHmac, timingSafeEqual } from "node:crypto";
import { PRO_CURRENCY, PRO_PRICE_PAISE } from "./pro-plan";

/*
 * Razorpay over its REST API. Keys come from the environment and are never
 * sent to the browser except the public key id, which Checkout needs.
 */

const API = "https://api.razorpay.com/v1";

export class PaymentsNotConfiguredError extends Error {
  constructor() {
    super("Payments are not configured on this server.");
    this.name = "PaymentsNotConfiguredError";
  }
}

export function razorpayKeys(): { keyId: string; keySecret: string } {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new PaymentsNotConfiguredError();
  return { keyId, keySecret };
}

export function razorpayWebhookSecret(): string {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) throw new PaymentsNotConfiguredError();
  return secret;
}

/** Creates a one-time order for the Pro plan and tags it with the buyer. */
export async function createProOrder(userId: string): Promise<{ orderId: string; keyId: string }> {
  const { keyId, keySecret } = razorpayKeys();
  const response = await fetch(`${API}/orders`, {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      amount: PRO_PRICE_PAISE,
      currency: PRO_CURRENCY,
      receipt: `pro-${userId}`.slice(0, 40),
      notes: { userId, plan: "pro" },
    }),
  });
  if (!response.ok) {
    throw new Error(`Razorpay order creation failed with status ${response.status}`);
  }
  const order = (await response.json()) as { id?: unknown };
  if (typeof order.id !== "string") throw new Error("Razorpay returned no order id");
  return { orderId: order.id, keyId };
}

/** Checks Razorpay's signature over the exact raw body. */
export function verifyWebhookSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type PaidOrder = { userId: string; orderId: string };

/**
 * Reads an order.paid event. Returns null for anything else, or for an order
 * that is not the Pro price or was not created for a user.
 */
export function parseOrderPaid(event: unknown): PaidOrder | null {
  const data = event as {
    event?: unknown;
    payload?: { order?: { entity?: { id?: unknown; amount?: unknown; currency?: unknown; notes?: { userId?: unknown; plan?: unknown } } } };
  };
  if (data.event !== "order.paid") return null;
  const order = data.payload?.order?.entity;
  if (!order || typeof order.id !== "string") return null;
  if (order.amount !== PRO_PRICE_PAISE || order.currency !== PRO_CURRENCY) return null;
  if (order.notes?.plan !== "pro" || typeof order.notes.userId !== "string") return null;
  return { userId: order.notes.userId, orderId: order.id };
}

/**
 * Checks the signature Razorpay Checkout returns to the browser after a payment:
 * HMAC-SHA256 of "order_id|payment_id" with the key secret. It only proves that
 * Razorpay saw this order and payment; the caller must still check the order.
 */
export function verifyPaymentSignature(
  input: { orderId: string; paymentId: string; signature: string },
  keySecret: string,
): boolean {
  const expected = createHmac("sha256", keySecret)
    .update(`${input.orderId}|${input.paymentId}`)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(input.signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type RazorpayOrder = {
  id?: unknown;
  amount?: unknown;
  currency?: unknown;
  status?: unknown;
  notes?: { userId?: unknown; plan?: unknown };
};

/** Reads one order from Razorpay's REST API, with the server's key secret. */
export async function fetchOrder(orderId: string): Promise<RazorpayOrder | null> {
  const { keyId, keySecret } = razorpayKeys();
  const response = await fetch(`${API}/orders/${encodeURIComponent(orderId)}`, {
    headers: { authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` },
    cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Razorpay order lookup failed with status ${response.status}`);
  return (await response.json()) as RazorpayOrder;
}

export type OrderCheck = "paid" | "pending" | "refused";

/**
 * Decides whether an order grants Pro to this user: it must be our Pro order
 * for the Pro price, created for this account, and fully paid. "pending" means
 * the payment exists but Razorpay has not marked the order paid yet.
 */
export function checkProOrder(order: RazorpayOrder, userId: string): OrderCheck {
  if (order.amount !== PRO_PRICE_PAISE || order.currency !== PRO_CURRENCY) return "refused";
  if (order.notes?.plan !== "pro" || order.notes.userId !== userId) return "refused";
  if (order.status === "paid") return "paid";
  return order.status === "created" || order.status === "attempted" ? "pending" : "refused";
}

/** True when Razorpay keys are configured, so checkout can run. */
export function isRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}
