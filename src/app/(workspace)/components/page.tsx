import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Puzzle } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { countNodes } from "@/core/editor/tree-operations";
import type { ComponentDocument } from "@/core/schema/component.schema";
import { GenerateComponentForm } from "@/features/ai-builder/components/generate-component-form";
import { ComponentCardActions } from "@/features/component-library/components/component-card-actions";
import { ImportLocalComponents } from "@/features/component-library/components/import-local-components";
import { getComponentDocuments } from "@/features/component-library/services/component-library.service";
import { requireUser } from "@/services/auth/current-user";
import { listComponents } from "@/services/documents/component-workspace";
import { getDocumentStore } from "@/services/documents/document-store";

export const metadata: Metadata = { title: "Components" };

interface ListItem {
  document: ComponentDocument;
  /** "sample": built-in; "edited": a sample with this account's copy; "saved": made by the account. */
  origin: "sample" | "edited" | "saved";
}

async function ComponentsList() {
  const user = await requireUser();
  const [saved, samples] = await Promise.all([
    listComponents(getDocumentStore(), user.id),
    getComponentDocuments(),
  ]);

  const savedIds = new Set(saved.map((record) => record.document.id));
  const sampleIds = new Set(samples.map((doc) => doc.id));
  const items: ListItem[] = [
    ...saved.map((record) => ({
      document: record.document,
      origin: sampleIds.has(record.document.id) ? ("edited" as const) : ("saved" as const),
    })),
    ...samples
      .filter((doc) => !savedIds.has(doc.id))
      .map((document) => ({ document, origin: "sample" as const })),
  ];

  return (
    <>
      <ImportLocalComponents userId={user.id} />
      {items.length === 0 ? (
        <EmptyState
          icon={<Puzzle />}
          title="No saved components"
          description="Components you build in the visual editor will be listed here for reuse across projects."
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(({ document: doc, origin }) => (
            <li key={doc.id}>
              <Card className="relative h-full transition-shadow focus-within:shadow-md hover:shadow-md">
                <CardHeader>
                  <CardTitle>
                    <Link
                      href={`/editor/${doc.id}`}
                      className="rounded-sm after:absolute after:inset-0 after:content-['']"
                    >
                      {doc.name}
                    </Link>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  <Badge>{countNodes(doc.root)} nodes</Badge>
                  {origin === "sample" ? <Badge>Sample</Badge> : null}
                  {origin === "edited" ? <Badge>Edited</Badge> : null}
                  <ComponentCardActions
                    componentId={doc.id}
                    name={doc.name}
                    origin={origin}
                  />
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function ComponentsPage() {
  return (
    <>
      <PageHeader
        title="Components"
        description="Your saved component library."
      />
      <div className="mb-8 space-y-8">
        <GenerateComponentForm />
        <Suspense fallback={<div role="status" aria-label="Loading components" className="h-48 animate-pulse rounded-lg bg-muted" />}>
          <ComponentsList />
        </Suspense>
      </div>
    </>
  );
}
