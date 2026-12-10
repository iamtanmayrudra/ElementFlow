import type { Metadata } from "next";
import { Suspense } from "react";
import { parseComponentDocument } from "@/core/schema/component.schema";
import { ComponentNotFound } from "@/features/component-library/components/component-not-found";
import { getComponentDocument } from "@/features/component-library/services/component-library.service";
import { VersionHistoryView } from "@/features/version-history/components/version-history-view";
import { requireUser } from "@/services/auth/current-user";
import { loadComponent } from "@/services/documents/component-workspace";
import { getDocumentStore } from "@/services/documents/document-store";

export const metadata: Metadata = { title: "Version history" };

// `params` is URL data and the history is per user: read both inside Suspense.
async function HistoryContent({
  params,
}: {
  params: PageProps<"/editor/[componentId]/history">["params"];
}) {
  const { componentId } = await params;
  const user = await requireUser();
  const store = getDocumentStore();
  const sampleRaw = await getComponentDocument(componentId);
  const sample = sampleRaw ? parseComponentDocument(sampleRaw) : null;
  const view = await loadComponent(store, user.id, componentId, sample?.success ? sample.data : null);
  if (!view) return <ComponentNotFound />;

  const versions = await store.listVersions(user.id, componentId);
  return (
    <VersionHistoryView
      componentId={componentId}
      current={view.current}
      versions={versions.map(({ id, savedAt, label, document }) => ({
        id,
        savedAt,
        label,
        document,
      }))}
    />
  );
}

export default function HistoryPage({
  params,
}: PageProps<"/editor/[componentId]/history">) {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-label="Loading version history"
          className="h-96 animate-pulse rounded-lg bg-muted"
        />
      }
    >
      <HistoryContent params={params} />
    </Suspense>
  );
}
