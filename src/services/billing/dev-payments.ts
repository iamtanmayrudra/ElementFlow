/*
 * Test-mode card payment for local development only. It never charges a card:
 * the only accepted number is the standard test card 4111 1111 1111 1111. It is
 * off in production, whatever the environment variables say.
 */

export const TEST_CARD_NUMBER = "4111111111111111";

export function devPaymentsEnabled(): boolean {
  return process.env.NODE_ENV === "development";
}

export type TestCardInput = {
  cardNumber: string;
  expiry: string;
  cvc: string;
};

export type TestCardResult =
  | { ok: true }
  | { ok: false; message: string };

/** Checks the form fields and the test card. Digits only, expiry not past. */
export function checkTestCard(input: TestCardInput, now: Date = new Date()): TestCardResult {
  const number = input.cardNumber.replace(/[\s-]/g, "");
  if (!/^\d{13,19}$/.test(number)) return { ok: false, message: "Enter a valid card number." };

  const expiry = /^(\d{2})\s*\/\s*(\d{2})$/.exec(input.expiry.trim());
  if (!expiry) return { ok: false, message: "Enter the expiry as MM/YY." };
  const month = Number(expiry[1]);
  const year = 2000 + Number(expiry[2]);
  if (month < 1 || month > 12) return { ok: false, message: "Enter a valid expiry month." };
  // A card is valid through the last day of its expiry month.
  const expiresAt = new Date(Date.UTC(year, month, 1));
  if (expiresAt <= now) return { ok: false, message: "This card has expired." };

  if (!/^\d{3,4}$/.test(input.cvc.trim())) return { ok: false, message: "Enter the CVC." };

  if (number !== TEST_CARD_NUMBER) {
    return { ok: false, message: "Declined. In test mode, use the test card 4111 1111 1111 1111." };
  }
  return { ok: true };
}
