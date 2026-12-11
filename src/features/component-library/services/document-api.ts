import type { ComponentDocument } from "@/core/schema/component.schema";
import type { DocumentStorage } from "@/services/storage/document-storage";

/*
 * Browser client for the component API. Every call is authenticated by the
 * session cookie; the server decides which account the data belongs to.
 */

export class DocumentApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "DocumentApiError";
  }
}

// Browsers only accept keepalive bodies up to 64 KB; larger saves use a normal request.
const KEEPALIVE_LIMIT_BYTES = 60_000;

async function send<T>(
  url: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
  keepalive = false,
): Promise<T> {
  const payload = body === undefined ? undefined : JSON.stringify(body);
  const response = await fetch(url, {
    method,
    headers: payload === undefined ? undefined : { "content-type": "application/json" },
    body: payload,
    keepalive: keepalive && payload !== undefined && payload.length < KEEPALIVE_LIMIT_BYTES,
  });
  const data = (await response.json().catch(() => null)) as
    | ({ error?: { message?: string } } & T)
    | null;
  if (!response.ok) {
    throw new DocumentApiError(
      data?.error?.message ?? "The request failed. Try again.",
      response.status,
    );
  }
  return data as T;
}

export async function saveComponent(document: ComponentDocument, keepalive = false): Promise<void> {
  await send(`/api/documents/${encodeURIComponent(document.id)}`, "PUT", { document }, keepalive);
}

export async function createComponent(document: ComponentDocument): Promise<void> {
  await send("/api/documents", "POST", { document });
}

export async function renameComponent(componentId: string, name: string): Promise<void> {
  await send(`/api/documents/${encodeURIComponent(componentId)}`, "PATCH", { name });
}

/** Deletes the saved copy; for a built-in sample this resets it to the original. */
export async function deleteComponent(componentId: string): Promise<void> {
  await send(`/api/documents/${encodeURIComponent(componentId)}`, "DELETE");
}

export async function addVersion(
  componentId: string,
  document: ComponentDocument,
  label: string,
): Promise<void> {
  await send(`/api/documents/${encodeURIComponent(componentId)}/versions`, "POST", {
    document,
    label,
  });
}

export async function removeVersion(componentId: string, versionId: string): Promise<void> {
  await send(
    `/api/documents/${encodeURIComponent(componentId)}/versions/${encodeURIComponent(versionId)}`,
    "DELETE",
  );
}

export interface ImportPayload {
  documents: {
    document: unknown;
    versions: { savedAt: string; label: string; document: unknown }[];
  }[];
}

export interface ImportOutcome {
  imported: number;
  skipped: number;
  overLimit: number;
  invalid: number;
}

export function importComponents(payload: ImportPayload): Promise<ImportOutcome> {
  return send<ImportOutcome & { ok: boolean }>("/api/documents/import", "POST", payload);
}

/** Autosave target for the editor. */
export const componentStorage: DocumentStorage = {
  save: (document) => saveComponent(document as ComponentDocument, true),
};
