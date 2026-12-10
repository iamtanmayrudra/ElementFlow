import type { ComponentDocument } from "@/core/schema/component.schema";

/**
 * Save target for the editor's autosave. The editor depends only on this
 * interface; the implementation sends the document to the server.
 */
export interface DocumentStorage {
  save(document: ComponentDocument): Promise<void>;
}
