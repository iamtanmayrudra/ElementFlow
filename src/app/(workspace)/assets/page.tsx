import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/feedback/page-header";
import { AssetLibrary } from "@/features/assets/components/asset-library";
import { requireUser } from "@/services/auth/current-user";

export const metadata: Metadata = { title: "Assets" };

/** Reads the session, so it sits behind Suspense to keep the page instant. */
async function SignedInAssets() {
  await requireUser();
  return <AssetLibrary mode="manage" />;
}

export default function AssetsPage() {
  return (
    <>
      <PageHeader
        title="Assets"
        description="Images you upload. Use any of them in an Image element in any component. Deleting one leaves elements that use it without a picture."
      />
      <Suspense fallback={null}>
        <SignedInAssets />
      </Suspense>
    </>
  );
}
