import Anthropic from "@anthropic-ai/sdk";
import { AIServiceError } from "@/core/ai/errors";
import type {
  AICompletion,
  AICompletionRequest,
  AIProvider,
} from "@/core/ai/types";

/** The model used unless `COMPOFORGE_AI_MODEL` says otherwise. */
export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";

/** Component documents are compact JSON; this leaves ample headroom. */
const MAX_OUTPUT_TOKENS = 16_000;

export interface AnthropicProviderOptions {
  /** Defaults to the SDK's own credential resolution (env var or CLI login). */
  apiKey?: string;
  model?: string;
  /** Reasoning depth; only sent when set (older models reject it). */
  effort?: "low" | "medium" | "high" | "xhigh" | "max";
  timeoutMs?: number;
  /** Test seam: a client (or fake) to use instead of constructing one. */
  client?: Pick<Anthropic, "messages">;
}

/** Translate SDK failures into safe, user-facing errors. */
function toServiceError(error: unknown): AIServiceError {
  if (error instanceof AIServiceError) return error;
  if (error instanceof Anthropic.APIUserAbortError) {
    return new AIServiceError("aborted", "The request was cancelled.");
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    return new AIServiceError(
      "timeout",
      "The AI took too long to respond. Please try again.",
    );
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new AIServiceError(
      "rate_limited",
      "The AI service is busy. Please wait a moment and try again.",
    );
  }
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  ) {
    return new AIServiceError(
      "not_configured",
      "The AI service is not set up correctly. Contact the site administrator.",
      `provider rejected credentials (${error.status})`,
    );
  }
  const status = error instanceof Anthropic.APIError ? error.status : undefined;
  return new AIServiceError(
    "provider_unavailable",
    "The AI service is unavailable right now. Please try again.",
    status ? `provider error ${status}` : "provider connection error",
  );
}

export function createAnthropicProvider(
  options: AnthropicProviderOptions = {},
): AIProvider {
  const model = options.model ?? DEFAULT_ANTHROPIC_MODEL;
  // Credentials stay on the server; with no explicit key the SDK resolves
  // them from the environment.
  const client =
    options.client ??
    new Anthropic({
      ...(options.apiKey ? { apiKey: options.apiKey } : {}),
      maxRetries: 1,
      timeout: options.timeoutMs ?? 55_000,
    });

  return {
    name: "anthropic",
    async complete(request: AICompletionRequest): Promise<AICompletion> {
      let response;
      try {
        response = await client.messages.create(
          {
            model,
            max_tokens: MAX_OUTPUT_TOKENS,
            system: request.system,
            messages: request.messages,
            ...(options.effort
              ? { output_config: { effort: options.effort } }
              : {}),
          },
          { signal: request.signal },
        );
      } catch (error) {
        throw toServiceError(error);
      }

      if (response.stop_reason === "refusal") {
        throw new AIServiceError(
          "refused",
          "The AI declined this request. Try describing a different component.",
          `refusal category: ${response.stop_details?.category ?? "unknown"}`,
        );
      }
      if (response.stop_reason === "max_tokens") {
        throw new AIServiceError(
          "invalid_output",
          "The component was too large for the AI to finish. Ask for something smaller.",
          "output hit max_tokens",
        );
      }

      const text = response.content
        .flatMap((block) => (block.type === "text" ? [block.text] : []))
        .join("");
      return {
        text,
        usage: {
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens,
        },
      };
    },
  };
}
