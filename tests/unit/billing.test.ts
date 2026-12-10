import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { PRO_CURRENCY, PRO_PRICE_PAISE } from "@/services/billing/pro-plan";
import { parseOrderPaid, verifyWebhookSignature } from "@/services/billing/razorpay";

const secret = "webhook-test-secret";

function sign(body: string, key = secret): string {
  return createHmac("sha256", key).update(body).digest("hex");
}

function orderPaid(overrides: Record<string, unknown> = {}) {
  return {
    event: "order.paid",
    payload: {
      order: {
        entity: {
          id: "order_123",
          amount: PRO_PRICE_PAISE,
          currency: PRO_CURRENCY,
          notes: { userId: "user-1", plan: "pro" },
          ...overrides,
        },
      },
    },
  };
}

describe("verifyWebhookSignature", () => {
  it("accepts a signature made with the webhook secret over the same body", () => {
    const body = JSON.stringify(orderPaid());
    expect(verifyWebhookSignature(body, sign(body), secret)).toBe(true);
  });

  it("rejects a changed body, a wrong secret, or a missing signature", () => {
    const body = JSON.stringify(orderPaid());
    expect(verifyWebhookSignature(body + " ", sign(body), secret)).toBe(false);
    expect(verifyWebhookSignature(body, sign(body, "other"), secret)).toBe(false);
    expect(verifyWebhookSignature(body, null, secret)).toBe(false);
  });
});

describe("parseOrderPaid", () => {
  it("returns the buyer for a paid Pro order", () => {
    expect(parseOrderPaid(orderPaid())).toEqual({ userId: "user-1", orderId: "order_123" });
  });

  it("ignores other events", () => {
    expect(parseOrderPaid({ ...orderPaid(), event: "payment.failed" })).toBeNull();
  });

  it("ignores an amount or currency other than the Pro price", () => {
    expect(parseOrderPaid(orderPaid({ amount: 100 }))).toBeNull();
    expect(parseOrderPaid(orderPaid({ currency: "USD" }))).toBeNull();
  });

  it("ignores orders not created for the Pro plan", () => {
    expect(parseOrderPaid(orderPaid({ notes: { userId: "user-1" } }))).toBeNull();
    expect(parseOrderPaid(orderPaid({ notes: { plan: "pro" } }))).toBeNull();
  });
});
