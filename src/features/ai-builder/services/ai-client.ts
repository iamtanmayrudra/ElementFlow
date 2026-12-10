import type { AIErrorCode } from "@/core/ai/errors";
import { resolvedPatchSchema, type ResolvedPatch } from "@/core/ai/patch";
import {
  parseComponentDocument,
  type ComponentDocument,
} from "@/core/schema/component.schema";

/*
 * Browser-side access to the AI endpoints. Responses are untrusted: documents
 * and patches are validated again here before anything touches the editor.
 */

export interface AIClientError {
  code: AIErrorCode | "network" | "bad_response";
  message: string;
  retryable: boolean;
}

export type AIClientResult<T> =
  { ok: true; value: T } | { ok: false; error: AIClientError };

export interface GeneratedComponent {
  document: ComponentDocument;
  summary: string;
  provider: string;
}

export interface ModifiedComponent {
  patch: ResolvedPatch;
  summary: string;
  provider: string;
}

const NETWORK_ERROR: AIClientError = {
  code: "network",
  message: "Could not reach the server. Check your connection and try again.",
  retryable: true,
};

const BAD_RESPONSE: AIClientError = {
  code: "bad_response",
  message: "The server sent an unexpected response. Please try again.",
  retryable: true,
};

function fail<T>(error: AIClientError): AIClientResult<T> {
  return { ok: false, error };
}

async function post(
  url: string,
  body: unknown,
  signal: AbortSignal,
): Promise<AIClientResult<Record<string, unknown>>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    return signal.aborted
      ? fail({ code: "aborted", message: "Cancelled.", retryable: false })
      : fail(NETWORK_ERROR);
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return fail(BAD_RESPONSE);
  }
  if (typeof json !== "object" || json === null) return fail(BAD_RESPONSE);
  const payload = json as Record<string, unknown>;

  if (payload.ok === true) return { ok: true, value: payload };

  const error = payload.error as Partial<AIClientError> | undefined;
  if (typeof error?.message === "string" && typeof error.code === "string") {
    return fail({
      code: error.code,
      message: error.message,
      retryable: error.retryable === true,
    });
  }
  return fail(BAD_RESPONSE);
}

export async function generateComponent(
  prompt: string,
  signal: AbortSignal,
): Promise<AIClientResult<GeneratedComponent>> {
  const result = await post("/api/ai/generate", { prompt }, signal);
  if (!result.ok) return result;

  const parsed = parseComponentDocument(result.value.document);
  if (!parsed.success) return fail(BAD_RESPONSE);
  return {
    ok: true,
    value: {
      document: parsed.data,
      summary: String(result.value.summary ?? ""),
      provider: String(result.value.provider ?? ""),
    },
  };
}

export async function modifyComponent(
  args: {
    document: ComponentDocument;
    instruction: string;
    selectedNodeId: string | null;
  },
  signal: AbortSignal,
): Promise<AIClientResult<ModifiedComponent>> {
  const result = await post("/api/ai/modify", args, signal);
  if (!result.ok) return result;

  const patch = resolvedPatchSchema.safeParse(result.value.patch);
  if (!patch.success) return fail(BAD_RESPONSE);
  return {
    ok: true,
    value: {
      patch: patch.data,
      summary: String(result.value.summary ?? ""),
      provider: String(result.value.provider ?? ""),
    },
  };
}

/** Which provider the server is configured with, or null if unknown. */
export async function fetchAIProvider(): Promise<string | null> {
  try {
    const response = await fetch("/api/ai/status");
    if (!response.ok) return null;
    const json = (await response.json()) as { provider?: unknown };
    return typeof json.provider === "string" ? json.provider : null;
  } catch {
    return null;
  }
}
