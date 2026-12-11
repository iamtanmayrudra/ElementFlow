import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { PRO_CURRENCY, PRO_PRICE_PAISE } from "@/services/billing/pro-plan";
import {
  checkProOrder,
  parseOrderPaid,
  verifyPaymentSignature,
  verifyWebhookSignature,
} from "@/services/billing/razorpay";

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

describe("verifyPaymentSignature", () => {
  const keySecret = "key-secret-test";
  const input = { orderId: "order_123", paymentId: "pay_456" };
  const good = createHmac("sha256", keySecret).update("order_123|pay_456").digest("hex");

  it("accepts the signature Razorpay Checkout returns for the order and payment", () => {
    expect(verifyPaymentSignature({ ...input, signature: good }, keySecret)).toBe(true);
  });

  it("rejects a signature for another payment, another order, or another secret", () => {
    expect(verifyPaymentSignature({ orderId: "order_123", paymentId: "pay_999", signature: good }, keySecret)).toBe(false);
    expect(verifyPaymentSignature({ orderId: "order_999", paymentId: "pay_456", signature: good }, keySecret)).toBe(false);
    expect(verifyPaymentSignature({ ...input, signature: good }, "other-secret")).toBe(false);
    expect(verifyPaymentSignature({ ...input, signature: "" }, keySecret)).toBe(false);
  });
});

describe("checkProOrder", () => {
  const order = {
    id: "order_123",
    amount: PRO_PRICE_PAISE,
    currency: PRO_CURRENCY,
    status: "paid",
    notes: { userId: "user-1", plan: "pro" },
  };

  it("grants Pro for a paid Pro order created for this user", () => {
    expect(checkProOrder(order, "user-1")).toBe("paid");
  });

  it("refuses an order that belongs to another user", () => {
    expect(checkProOrder(order, "user-2")).toBe("refused");
  });

  it("refuses the wrong amount, currency or plan", () => {
    expect(checkProOrder({ ...order, amount: 100 }, "user-1")).toBe("refused");
    expect(checkProOrder({ ...order, currency: "USD" }, "user-1")).toBe("refused");
    expect(checkProOrder({ ...order, notes: { userId: "user-1", plan: "free" } }, "user-1")).toBe("refused");
  });

  it("reports an unpaid order as pending, and a failed one as refused", () => {
    expect(checkProOrder({ ...order, status: "created" }, "user-1")).toBe("pending");
    expect(checkProOrder({ ...order, status: "failed" }, "user-1")).toBe("refused");
  });
});
