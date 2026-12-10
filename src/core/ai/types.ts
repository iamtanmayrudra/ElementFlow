import type { ComponentDocument } from "../schema/component.schema";
import type { ResolvedPatch } from "./patch";

export interface AIMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AICompletionRequest {
  system: string;
  messages: AIMessage[];
  signal?: AbortSignal;
}

export interface AIUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface AICompletion {
  /** Raw model text; the service extracts and validates the JSON in it. */
  text: string;
  usage?: AIUsage;
}

/**
 * Provider-independent model access. Implementations live on the server
 * (`services/ai`); `core/ai` never imports a vendor SDK.
 */
export interface AIProvider {
  readonly name: string;
  complete(request: AICompletionRequest): Promise<AICompletion>;
}

export interface AIResultMeta {
  /** Short, human-readable description of what the AI did. */
  summary: string;
  provider: string;
  /** Model calls used, including repair attempts. */
  attempts: number;
  usage: AIUsage;
}

export interface GenerateResult extends AIResultMeta {
  document: ComponentDocument;
}

export interface ModifyOptions {
  /** Node the user has selected; a hint for where to apply the change. */
  selectedNodeId?: string | null;
  signal?: AbortSignal;
}

export interface ModifyResult extends AIResultMeta {
  /**
   * Validated, id-resolved patch. Returned (instead of a replacement
   * document) so the client applies it to its *current* document and edits
   * made while the request was running are not overwritten.
   */
  patch: ResolvedPatch;
  /** The input document with `patch` applied (what the server validated). */
  document: ComponentDocument;
}

/**
 * Provider-independent AI operations (blueprint section 9). Results carry
 * metadata next to the document, so they are wrapped rather than bare.
 */
export interface AIComponentService {
  generate(
    prompt: string,
    options?: { signal?: AbortSignal },
  ): Promise<GenerateResult>;
  modify(
    document: ComponentDocument,
    instruction: string,
    options?: ModifyOptions,
  ): Promise<ModifyResult>;
}
