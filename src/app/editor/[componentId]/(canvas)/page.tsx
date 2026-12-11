import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { parseComponentDocument } from "@/core/schema/component.schema";
import { ComponentNotFound } from "@/features/component-library/components/component-not-found";
import {
  getComponentDocument,
  getComponentDocumentIds,
} from "@/features/component-library/services/component-library.service";
import { EditorShell } from "@/features/visual-editor/components/editor-shell";
import { requireUser } from "@/services/auth/current-user";
import { loadComponent } from "@/services/documents/component-workspace";
import { getDocumentStore } from "@/services/documents/document-store";

// Pre-render the known fixture documents so they are static under Cache Components.
export async function generateStaticParams() {
  const ids = await getComponentDocumentIds();
  return ids.map((componentId) => ({ componentId }));
}

export async function generateMetadata({
  params,
}: PageProps<"/editor/[componentId]">): Promise<Metadata> {
  const { componentId } = await params;
  const document = await getComponentDocument(componentId);
  return { title: document ? `Editor · ${document.name}` : "Editor" };
}

function BackLink() {
  return (
    <Link
      href="/components"
      className="inline-flex items-center gap-1 rounded-sm text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Components
    </Link>
  );
}

function EditorFallback() {
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-surface px-4">
        <BackLink />
      </header>
      <main
        role="status"
        aria-label="Loading editor"
        className="flex-1 animate-pulse bg-muted"
      />
    </div>
  );
}

// `params` is URL data and the document is per user: read both inside Suspense.
async function EditorContent({
  params,
}: {
  params: PageProps<"/editor/[componentId]">["params"];
}) {
  const { componentId } = await params;
  const user = await requireUser();

  const sampleRaw = await getComponentDocument(componentId);
  // Documents are validated at every trust boundary, including our own fixtures.
  const sample = sampleRaw ? parseComponentDocument(sampleRaw) : null;
  if (sample && !sample.success) {
    throw new Error(`Component "${componentId}" failed validation.`);
  }

  const view = await loadComponent(
    getDocumentStore(),
    user.id,
    componentId,
    sample?.success ? sample.data : null,
  );
  if (!view) return <ComponentNotFound />;

  return (
    <EditorShell
      originalDocument={view.original}
      currentDocument={view.current}
      plan={user.plan}
    />
  );
}

export default function EditorPage({
  params,
}: PageProps<"/editor/[componentId]">) {
  return (
    <Suspense fallback={<EditorFallback />}>
      <EditorContent params={params} />
    </Suspense>
  );
}
