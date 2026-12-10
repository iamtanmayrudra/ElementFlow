import type { Metadata } from "next";
import { Suspense } from "react";
import { parseComponentDocument } from "@/core/schema/component.schema";
import { ComponentNotFound } from "@/features/component-library/components/component-not-found";
import { getComponentDocument } from "@/features/component-library/services/component-library.service";
import { ExportPlayground } from "@/features/code-export/components/export-playground";
import { requireUser } from "@/services/auth/current-user";
import { loadComponent } from "@/services/documents/component-workspace";
import { getDocumentStore } from "@/services/documents/document-store";

export const metadata: Metadata = { title: "Export code" };

// `params` is URL data and the document is per user: read both inside Suspense.
async function ExportContent({
  params,
}: {
  params: PageProps<"/editor/[componentId]/export">["params"];
}) {
  const { componentId } = await params;
  const user = await requireUser();
  const sampleRaw = await getComponentDocument(componentId);
  const sample = sampleRaw ? parseComponentDocument(sampleRaw) : null;
  const view = await loadComponent(
    getDocumentStore(),
    user.id,
    componentId,
    sample?.success ? sample.data : null,
  );
  if (!view) return <ComponentNotFound />;
  return <ExportPlayground source={view.current} />;
}

export default function ExportPage({
  params,
}: PageProps<"/editor/[componentId]/export">) {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-label="Loading export"
          className="h-96 animate-pulse rounded-lg bg-muted"
        />
      }
    >
      <ExportContent params={params} />
    </Suspense>
  );
}
