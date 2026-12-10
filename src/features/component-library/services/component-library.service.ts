import type { ComponentDocument } from "@/core/schema/component.schema";
import { SAMPLE_DOCUMENTS } from "../templates/sample-documents";

/**
 * Data-access boundary for component documents. Backed by the fixture
 * documents until persistence exists; keep the signatures stable.
 */

export async function getComponentDocuments(): Promise<ComponentDocument[]> {
  return [...SAMPLE_DOCUMENTS];
}

export async function getComponentDocument(
  id: string,
): Promise<ComponentDocument | null> {
  return SAMPLE_DOCUMENTS.find((doc) => doc.id === id) ?? null;
}

export async function getComponentDocumentIds(): Promise<string[]> {
  return SAMPLE_DOCUMENTS.map((doc) => doc.id);
}
