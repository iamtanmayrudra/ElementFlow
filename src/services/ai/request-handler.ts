import { z } from "zod";
import { AIServiceError, isAIServiceError } from "@/core/ai/errors";
import { MAX_PROMPT_LENGTH, createAIComponentService } from "@/core/ai/service";
import type { AIComponentService } from "@/core/ai/types";
import { userFromRequest } from "@/services/auth/accounts";
import type { PublicUser } from "@/services/auth/user-store";
import { createConfiguredProvider } from "./provider-factory";
import { createRateLimiter, type RateLimiter } from "./rate-limit";

/*
 * HTTP boundary for the AI endpoints. Everything is validated here: size,
 * content type, shape, rate. Nothing the model or a client says can reach
 * the filesystem, the network or the renderer without passing the schemas.
 */

export const MAX_BODY_BYTES = 400_000;
export const REQUEST_TIMEOUT_MS = 90_000;
export const RATE_LIMIT = { limit: 12, windowMs: 60_000 };

export type AIEndpoint = "generate" | "modify";

export interface HandlerDependencies {
  getService(): AIComponentService;
  limiter: RateLimiter;
  /** The signed-in user making the request; null when there is no valid session. */
  authenticate(request: Request): Promise<PublicUser | null>;
  /** Structured log sink; never receives prompts or documents. */
  log(entry: Record<string, unknown>): void;
}

const generateBody = z.object({
  prompt: z.string().max(MAX_PROMPT_LENGTH * 2),
});

const modifyBody = z.object({
  instruction: z.string().max(MAX_PROMPT_LENGTH * 2),
  document: z.unknown(),
  selectedNodeId: z.string().max(64).nullable().optional(),
});

let defaultService: AIComponentService | null = null;

export const defaultDependencies: HandlerDependencies = {
  getService() {
    defaultService ??= createAIComponentService(createConfiguredProvider());
    return defaultService;
  },
  limiter: createRateLimiter(RATE_LIMIT),
  authenticate: userFromRequest,
  log: (entry) => console.info(JSON.stringify(entry)),
};

const STATUS: Record<AIServiceError["code"], number> = {
  invalid_request: 400,
  rate_limited: 429,
  not_configured: 503,
  provider_unavailable: 502,
  timeout: 504,
  refused: 422,
  invalid_output: 502,
  unsupported: 422,
  conflict: 409,
  aborted: 499,
};

function errorResponse(error: AIServiceError, headers?: HeadersInit): Response {
  return Response.json(
    {
      ok: false,
      error: {
        code: error.code,
        message: error.message,
        retryable: error.retryable,
      },
    },
    { status: STATUS[error.code], headers },
  );
}

/** Best-effort client key for rate limiting (first hop of x-forwarded-for). */
function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "local";
}

async function readJson(request: Request): Promise<unknown> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().includes("application/json")) {
    throw new AIServiceError("invalid_request", "Send the request as JSON.");
  }
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) {
    throw new AIServiceError("invalid_request", "The request is too large.");
  }
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    throw new AIServiceError("invalid_request", "The request is too large.");
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AIServiceError(
      "invalid_request",
      "The request body is not valid JSON.",
    );
  }
}

export async function handleAIRequest(
  request: Request,
  endpoint: AIEndpoint,
  deps: HandlerDependencies = defaultDependencies,
): Promise<Response> {
  const started = Date.now();

  // Sessions are checked before anything else, so unauthenticated callers
  // cannot reach the model or use up the rate budget.
  const user = await deps.authenticate(request);
  if (!user) {
    return Response.json(
      {
        ok: false,
        error: {
          code: "unauthorized",
          message: "Sign in to use the AI builder.",
          retryable: false,
        },
      },
      { status: 401 },
    );
  }

  const limited = deps.limiter.check(clientKey(request));
  if (!limited.ok) {
    return errorResponse(
      new AIServiceError(
        "rate_limited",
        "You are sending requests too quickly. Please wait a moment.",
      ),
      { "Retry-After": String(limited.retryAfterSeconds) },
    );
  }

  try {
    const body = await readJson(request);
    const signal = AbortSignal.any([
      request.signal,
      AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    ]);
    const service = deps.getService();

    if (endpoint === "generate") {
      const parsed = generateBody.safeParse(body);
      if (!parsed.success) {
        throw new AIServiceError("invalid_request", "A prompt is required.");
      }
      const result = await service.generate(parsed.data.prompt, { signal });
      deps.log({
        event: "ai_request",
        endpoint,
        provider: result.provider,
        attempts: result.attempts,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        ms: Date.now() - started,
      });
      return Response.json({
        ok: true,
        document: result.document,
        summary: result.summary,
        provider: result.provider,
      });
    }

    const parsed = modifyBody.safeParse(body);
    if (!parsed.success) {
      throw new AIServiceError(
        "invalid_request",
        "An instruction and a component are required.",
      );
    }
    const result = await service.modify(
      parsed.data.document as Parameters<AIComponentService["modify"]>[0],
      parsed.data.instruction,
      { selectedNodeId: parsed.data.selectedNodeId, signal },
    );
    deps.log({
      event: "ai_request",
      endpoint,
      provider: result.provider,
      attempts: result.attempts,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      ms: Date.now() - started,
    });
    return Response.json({
      ok: true,
      patch: result.patch,
      summary: result.summary,
      provider: result.provider,
    });
  } catch (error) {
    if (isAIServiceError(error)) {
      deps.log({
        event: "ai_error",
        endpoint,
        code: error.code,
        detail: error.detail,
        ms: Date.now() - started,
      });
      return errorResponse(error);
    }
    // A bug, not a user error: log it, tell the client nothing specific.
    console.error("Unexpected AI handler failure", error);
    return errorResponse(
      new AIServiceError(
        "provider_unavailable",
        "Something went wrong. Please try again.",
      ),
    );
  }
}
