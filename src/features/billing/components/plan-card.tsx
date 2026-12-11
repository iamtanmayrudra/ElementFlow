"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import type { Plan } from "@/services/auth/user-store";

type RazorpayCheckout = new (options: Record<string, unknown>) => { open(): void };

/** What Razorpay Checkout returns to the browser after a successful payment. */
type PaymentResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

declare global {
  interface Window {
    Razorpay?: RazorpayCheckout;
  }
}

type OrderResponse = {
  ok: true;
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  name: string;
  email: string;
};

type PlanCardProps = {
  plan: Plan;
  priceLabel: string;
  razorpayConfigured: boolean;
  devPayments: boolean;
};

export function PlanCard({ plan, priceLabel, razorpayConfigured, devPayments }: PlanCardProps) {
  return (
    <Card className="max-w-xl p-6">
      <h2 className="text-base font-semibold">Plan</h2>
      {plan === "pro" ? (
        <p className="mt-2 text-sm">
          You have the <span className="font-medium">Pro plan</span>. It is a one-time payment
          with no renewal.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            Free accounts can build and export components. Pro unlocks the advanced elements. Pay{" "}
            {priceLabel} once, for life.
          </p>
          <div className="mt-5">
            {razorpayConfigured ? (
              <RazorpayUpgrade priceLabel={priceLabel} />
            ) : devPayments ? (
              <TestCardForm priceLabel={priceLabel} />
            ) : (
              <p className="text-sm text-muted-foreground">Payments are not available yet.</p>
            )}
          </div>
        </>
      )}
    </Card>
  );
}

function RazorpayUpgrade({ priceLabel }: { priceLabel: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [scriptReady, setScriptReady] = useState(false);

  async function startCheckout() {
    if (!window.Razorpay) {
      toast.error("The payment window is still loading. Try again in a moment.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/billing/order", { method: "POST" });
      const body = (await response.json().catch(() => null)) as
        | (OrderResponse | { error?: { message?: string } })
        | null;
      if (!response.ok || !body || !("ok" in body)) {
        toast.error(
          (body && "error" in body ? body.error?.message : undefined) ??
            "Could not start the payment.",
        );
        return;
      }
      const checkout = new window.Razorpay({
        key: body.keyId,
        amount: body.amount,
        currency: body.currency,
        order_id: body.orderId,
        name: "CompoForge",
        description: "Pro plan, one-time payment",
        prefill: { name: body.name, email: body.email },
        theme: { color: "#6d5efc" },
        handler: (payment: PaymentResponse) => {
          void confirmPayment(payment);
        },
        modal: { ondismiss: () => setPending(false) },
      });
      checkout.open();
    } catch {
      toast.error("Could not reach the server. Check your connection.");
    } finally {
      setPending(false);
    }
  }

  /**
   * The server checks Razorpay's signature and the order, then turns Pro on. If
   * Razorpay has not marked the order paid yet, the webhook finishes the upgrade.
   */
  async function confirmPayment(payment: PaymentResponse) {
    try {
      const response = await fetch("/api/billing/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payment),
      });
      if (response.ok) {
        toast.success("Payment confirmed. You now have the Pro plan.");
        router.refresh();
        return;
      }
      if (response.status === 202) {
        toast.info("Payment received. Pro turns on once Razorpay confirms it.");
        setTimeout(() => router.refresh(), 3000);
        return;
      }
      const body = (await response.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;
      toast.error(body?.error?.message ?? "Could not confirm the payment. Contact support if you were charged.");
    } catch {
      toast.error("Could not reach the server to confirm the payment. Check your connection.");
    }
  }

  return (
    <>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
      />
      <Button onClick={startCheckout} disabled={pending || !scriptReady}>
        {pending ? "Opening payment…" : `Upgrade to Pro for ${priceLabel}`}
      </Button>
    </>
  );
}

/** Development only. Test mode: no card is charged, and only the test card works. */
function TestCardForm({ priceLabel }: { priceLabel: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/dev-checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          cardNumber: String(form.get("cardNumber") ?? ""),
          expiry: String(form.get("expiry") ?? ""),
          cvc: String(form.get("cvc") ?? ""),
        }),
      });
      const body = (await response.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;
      if (!response.ok) {
        const message = body?.error?.message ?? "Payment failed. Try again.";
        setError(message);
        toast.error(message);
        return;
      }
      toast.success("Test payment complete. You now have the Pro plan.");
      router.refresh();
    } catch {
      const message = "Could not reach the server. Check your connection.";
      setError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <p className="rounded-md bg-primary-soft px-3 py-2 text-xs text-primary">
        Test mode. No real card is charged. Use the test card 4111 1111 1111 1111.
      </p>
      <div className="space-y-2">
        <Label htmlFor="test-card-number">Card number</Label>
        <Input
          id="test-card-number"
          name="cardNumber"
          inputMode="numeric"
          autoComplete="cc-number"
          defaultValue="4111 1111 1111 1111"
          required
          maxLength={23}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="test-card-expiry">Expiry (MM/YY)</Label>
          <Input
            id="test-card-expiry"
            name="expiry"
            autoComplete="cc-exp"
            defaultValue="12/30"
            required
            maxLength={5}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="test-card-cvc">CVC</Label>
          <Input
            id="test-card-cvc"
            name="cvc"
            inputMode="numeric"
            autoComplete="cc-csc"
            defaultValue="123"
            required
            maxLength={4}
          />
        </div>
      </div>
      {error ? (
        <p role="alert" className="rounded-md bg-destructive-soft px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Processing…" : `Pay ${priceLabel} (test)`}
      </Button>
    </form>
  );
}
