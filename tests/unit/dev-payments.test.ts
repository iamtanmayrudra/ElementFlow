import { describe, expect, it } from "vitest";
import { checkTestCard } from "@/services/billing/dev-payments";

const now = new Date("2026-12-10T00:00:00Z");
const good = { cardNumber: "4111 1111 1111 1111", expiry: "12/30", cvc: "123" };

describe("checkTestCard", () => {
  it("accepts the test card with a future expiry", () => {
    expect(checkTestCard(good, now)).toEqual({ ok: true });
  });

  it("declines any other card number", () => {
    const result = checkTestCard({ ...good, cardNumber: "4242424242424242" }, now);
    expect(result.ok).toBe(false);
  });

  it("rejects an expired card and keeps a card valid through its expiry month", () => {
    expect(checkTestCard({ ...good, expiry: "11/26" }, now).ok).toBe(false);
    // Still valid on 10 Dec 2026 because it runs to the end of December.
    expect(checkTestCard({ ...good, expiry: "12/26" }, now).ok).toBe(true);
    // Once January 2027 starts, the December 2026 card has expired.
    expect(checkTestCard({ ...good, expiry: "12/26" }, new Date("2027-01-01T00:00:00Z")).ok).toBe(false);
  });

  it("rejects malformed fields", () => {
    expect(checkTestCard({ ...good, cardNumber: "4111-abc" }, now).ok).toBe(false);
    expect(checkTestCard({ ...good, expiry: "1230" }, now).ok).toBe(false);
    expect(checkTestCard({ ...good, expiry: "13/30" }, now).ok).toBe(false);
    expect(checkTestCard({ ...good, cvc: "12" }, now).ok).toBe(false);
  });
});
