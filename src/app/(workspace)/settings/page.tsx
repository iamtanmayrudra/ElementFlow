import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/feedback/page-header";
import { PlanCard } from "@/features/billing/components/plan-card";
import { PasswordForm } from "@/features/account/components/password-form";
import { ProfileForm } from "@/features/account/components/profile-form";
import { requireUser } from "@/services/auth/current-user";
import { PRO_PRICE_LABEL } from "@/services/billing/pro-plan";
import { devPaymentsEnabled } from "@/services/billing/dev-payments";
import { isRazorpayConfigured } from "@/services/billing/razorpay";

export const metadata: Metadata = { title: "Settings" };

async function ProfileSettings() {
  const user = await requireUser();
  return (
    <div className="space-y-6">
      <ProfileForm initialName={user.name} email={user.email} />
      <PlanCard
        plan={user.plan}
        priceLabel={PRO_PRICE_LABEL}
        razorpayConfigured={isRazorpayConfigured()}
        devPayments={devPaymentsEnabled()}
      />
      <PasswordForm />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Your profile, plan and sign-in details." />
      <Suspense fallback={null}>
        <ProfileSettings />
      </Suspense>
    </>
  );
}
