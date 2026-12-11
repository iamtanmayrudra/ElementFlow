import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/feedback/page-header";
import { PlanCard } from "@/features/billing/components/plan-card";
import { PlanComparison } from "@/features/billing/components/plan-comparison";
import { requireUser } from "@/services/auth/current-user";
import { devPaymentsEnabled } from "@/services/billing/dev-payments";
import { PRO_PRICE_LABEL } from "@/services/billing/pro-plan";
import { isRazorpayConfigured } from "@/services/billing/razorpay";

export const metadata: Metadata = { title: "Plan" };

async function PlanContent() {
  const user = await requireUser();
  return (
    <div className="space-y-6">
      <PlanComparison plan={user.plan} priceLabel={PRO_PRICE_LABEL} />
      {user.plan === "free" ? (
        <p className="text-sm text-muted-foreground">
          Need an element that is locked in the editor? Upgrade once and it unlocks for good.
        </p>
      ) : null}
      <PlanCard
        plan={user.plan}
        priceLabel={PRO_PRICE_LABEL}
        razorpayConfigured={isRazorpayConfigured()}
        devPayments={devPaymentsEnabled()}
      />
    </div>
  );
}

export default function PlanPage() {
  return (
    <>
      <PageHeader
        title="Plan"
        description="Compare what Free and Pro include, and upgrade when you need the rest of the elements."
      />
      <Suspense fallback={null}>
        <PlanContent />
      </Suspense>
    </>
  );
}
