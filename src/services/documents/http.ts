import type { NextResponse } from "next/server";
import { errorJson } from "@/services/auth/http";
import { DocumentStoreError } from "./document-store";

/** Largest single component save (one document plus its JSON wrapper). */
export const MAX_COMPONENT_BODY_BYTES = 512 * 1024;
/** Largest browser import: up to MAX_DOCUMENTS_PER_USER components with history. */
export const MAX_IMPORT_BODY_BYTES = 8 * 1024 * 1024;

const STATUS = {
  exists: 409,
  quota: 409,
  invalid: 400,
  not_found: 404,
  plan: 403,
} as const;

/** Maps store and validation failures to responses; never leaks internals. */
export function workspaceErrorResponse(error: unknown): NextResponse {
  if (error instanceof DocumentStoreError) {
    return errorJson(STATUS[error.code], error.message);
  }
  console.error("workspace request failed", error);
  return errorJson(500, "Something went wrong. Try again.");
}
