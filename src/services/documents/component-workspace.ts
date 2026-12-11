import { z } from "zod";
import {
  parseComponentDocument,
  type ComponentDocument,
} from "@/core/schema/component.schema";
import {
  proElementLabels,
  proElementsAdded,
  type AccountPlan,
} from "@/core/schema/element-access";
import {
  DocumentStoreError,
  MAX_DOCUMENTS_PER_USER,
  MAX_LABEL_LENGTH,
  MAX_VERSIONS_PER_COMPONENT,
  type DocumentRecord,
  type DocumentStore,
  type ImportItem,
  type ImportResult,
  type VersionRecord,
} from "./document-store";

/*
 * Use cases for the component routes and pages. They validate untrusted input
 * (request bodies, browser imports) before anything reaches the store.
 */

export const COMPONENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const VERSION_ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

function validDocument(value: unknown): ComponentDocument {
  const parsed = parseComponentDocument(value);
  if (!parsed.success) {
    throw new DocumentStoreError("invalid", "The component data is not valid.");
  }
  return parsed.data;
}

function expectId(document: ComponentDocument, expected: string): void {
  if (document.id !== expected) {
    throw new DocumentStoreError("invalid", "The component id does not match the request.");
  }
}

export interface ComponentView {
  /** What the editor's Reset button returns to: the built-in sample, or the saved copy. */
  original: ComponentDocument;
  /** The user's saved copy if one exists, otherwise the sample. */
  current: ComponentDocument;
  hasSavedCopy: boolean;
}

/**
 * Resolve a component for one user. `sample` is the built-in fixture with the
 * same id, if any. Returns null when neither exists.
 */
export async function loadComponent(
  store: DocumentStore,
  ownerId: string,
  componentId: string,
  sample: ComponentDocument | null,
): Promise<ComponentView | null> {
  const record = await store.getDocument(ownerId, componentId);
  const current = record?.document ?? sample;
  if (!current) return null;
  return {
    original: sample ?? current,
    current,
    hasSavedCopy: record !== null,
  };
}

export function listComponents(store: DocumentStore, ownerId: string): Promise<DocumentRecord[]> {
  return store.listDocuments(ownerId);
}

/**
 * What the account may add. A free account cannot add Pro elements; the
 * baseline is what the component already had (its saved copy, else the sample).
 */
export interface ElementAccess {
  plan: AccountPlan;
  sample: ComponentDocument | null;
}

function assertElementsAllowed(
  access: ElementAccess | undefined,
  document: ComponentDocument,
  baseline: ComponentDocument | null,
): void {
  if (!access || access.plan === "pro") return;
  const added = proElementsAdded(baseline?.root ?? null, document.root);
  if (added.length > 0) {
    throw new DocumentStoreError(
      "plan",
      `${proElementLabels(added)} ${added.length === 1 ? "needs" : "need"} the Pro plan.`,
    );
  }
}

/** Save the user's copy (creates it on the first edit of a built-in sample). */
export async function saveComponent(
  store: DocumentStore,
  ownerId: string,
  value: unknown,
  componentId: string,
  access?: ElementAccess,
): Promise<DocumentRecord> {
  const document = validDocument(value);
  expectId(document, componentId);
  if (access && access.plan === "free") {
    const existing = await store.getDocument(ownerId, componentId);
    assertElementsAllowed(access, document, existing?.document ?? access.sample);
  }
  return store.putDocument(ownerId, document, { create: false });
}

export async function createComponent(
  store: DocumentStore,
  ownerId: string,
  value: unknown,
  access?: ElementAccess,
): Promise<DocumentRecord> {
  const document = validDocument(value);
  assertElementsAllowed(access, document, null);
  return store.putDocument(ownerId, document, { create: true });
}

const componentNameSchema = z.string().trim().min(1).max(100);

/**
 * Rename the user's component. On a built-in sample this creates the user's
 * copy, the same as any other edit.
 */
export async function renameComponent(
  store: DocumentStore,
  ownerId: string,
  componentId: string,
  value: unknown,
  sample: ComponentDocument | null,
): Promise<DocumentRecord> {
  if (!COMPONENT_ID_PATTERN.test(componentId)) {
    throw new DocumentStoreError("invalid", "Invalid component id.");
  }
  const name = componentNameSchema.safeParse(value);
  if (!name.success) {
    throw new DocumentStoreError("invalid", "Enter a name between 1 and 100 characters.");
  }
  const view = await loadComponent(store, ownerId, componentId, sample);
  if (!view) throw new DocumentStoreError("not_found", "That component no longer exists.");
  const document = validDocument({ ...view.current, name: name.data });
  return store.putDocument(ownerId, document, { create: false });
}

/**
 * Delete the user's saved copy and its history. For a built-in sample this
 * resets it to the original; a sample with no saved copy cannot be deleted.
 */
export async function deleteComponent(
  store: DocumentStore,
  ownerId: string,
  componentId: string,
): Promise<void> {
  if (!COMPONENT_ID_PATTERN.test(componentId)) {
    throw new DocumentStoreError("invalid", "Invalid component id.");
  }
  const removed = await store.deleteDocument(ownerId, componentId);
  if (!removed) throw new DocumentStoreError("not_found", "There is no saved copy to delete.");
}

const labelSchema = z.string().max(MAX_LABEL_LENGTH);

export async function saveVersion(
  store: DocumentStore,
  ownerId: string,
  componentId: string,
  value: { document?: unknown; label?: unknown },
): Promise<VersionRecord> {
  const document = validDocument(value.document);
  expectId(document, componentId);
  const label = labelSchema.safeParse(value.label ?? "");
  if (!label.success) {
    throw new DocumentStoreError("invalid", "The version label is too long.");
  }
  return store.addVersion(ownerId, componentId, document, label.data);
}

export async function deleteVersion(
  store: DocumentStore,
  ownerId: string,
  componentId: string,
  versionId: string,
): Promise<void> {
  if (!VERSION_ID_PATTERN.test(versionId)) {
    throw new DocumentStoreError("invalid", "Invalid version id.");
  }
  const removed = await store.removeVersion(ownerId, componentId, versionId);
  if (!removed) throw new DocumentStoreError("not_found", "That version no longer exists.");
}

const importPayload = z.object({
  documents: z
    .array(
      z.object({
        document: z.unknown(),
        versions: z
          .array(
            z.object({
              savedAt: z.string().max(40),
              label: z.string().max(MAX_LABEL_LENGTH),
              document: z.unknown(),
            }),
          )
          .max(MAX_VERSIONS_PER_COMPONENT),
      }),
    )
    .max(MAX_DOCUMENTS_PER_USER),
});

export interface ImportSummary extends ImportResult {
  invalid: number;
}

/**
 * Import components saved in a browser. Invalid items are dropped and counted;
 * a component the account already has is never overwritten.
 */
export async function importComponents(
  store: DocumentStore,
  ownerId: string,
  value: unknown,
  access?: ElementAccess,
): Promise<ImportSummary> {
  const payload = importPayload.safeParse(value);
  if (!payload.success) {
    throw new DocumentStoreError("invalid", "The import data is not in the expected format.");
  }

  let invalid = 0;
  const items: ImportItem[] = [];
  for (const entry of payload.data.documents) {
    const parsed = parseComponentDocument(entry.document);
    if (!parsed.success) {
      invalid += 1;
      continue;
    }
    // A free account's import cannot bring in Pro elements; such components are counted as skipped.
    if (access?.plan === "free" && proElementsAdded(null, parsed.data.root).length > 0) {
      invalid += 1;
      continue;
    }
    const versions: ImportItem["versions"] = [];
    for (const version of entry.versions) {
      const document = parseComponentDocument(version.document);
      if (!document.success || document.data.id !== parsed.data.id) continue;
      if (Number.isNaN(Date.parse(version.savedAt))) continue;
      versions.push({ savedAt: version.savedAt, label: version.label, document: document.data });
    }
    items.push({ document: parsed.data, versions });
  }

  const result = await store.importItems(ownerId, items);
  return { ...result, invalid };
}
