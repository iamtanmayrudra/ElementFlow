import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { UserRound } from "lucide-react";
import { PageHeader } from "@/components/feedback/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/services/auth/current-user";

export const metadata: Metadata = { title: "My profile" };

async function ProfileDetails() {
  const user = await requireUser();
  return (
    <Card className="max-w-xl p-6">
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-lg font-semibold text-primary"
        >
          <UserRound />
        </span>
        <div>
          <p className="text-lg font-semibold">{user.name}</p>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
      </div>
      <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Full name</dt>
          <dd className="mt-1 font-medium">{user.name}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Email</dt>
          <dd className="mt-1 font-medium">{user.email}</dd>
        </div>
      </dl>
      <div className="mt-6">
        <Link href="/settings" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          Edit profile settings
        </Link>
      </div>
    </Card>
  );
}

export default function ProfilePage() {
  return (
    <>
      <PageHeader title="My profile" description="Your account details." />
      <Suspense fallback={null}>
        <ProfileDetails />
      </Suspense>
    </>
  );
}
