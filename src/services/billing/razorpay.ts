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

/** True when Razorpay keys are configured, so checkout can run. */
export function isRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}
