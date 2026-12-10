/**
 * Failure categories the UI can act on. Messages are written for end users:
 * they never contain provider responses, keys or stack traces.
 */
export type AIErrorCode =
  | "invalid_request" // bad prompt / document from the caller
  | "rate_limited"
  | "not_configured" // provider missing or rejected our credentials
  | "provider_unavailable"
  | "timeout"
  | "refused" // the model declined the request
  | "invalid_output" // output never validated within the retry budget
  | "unsupported" // the demo provider cannot interpret the instruction
  | "conflict" // the document changed since the request was made
  | "aborted";

const RETRYABLE: ReadonlySet<AIErrorCode> = new Set([
  "rate_limited",
  "provider_unavailable",
  "timeout",
  "invalid_output",
]);

export class AIServiceError extends Error {
  readonly code: AIErrorCode;
  readonly retryable: boolean;
  /** Technical detail for server logs only; never sent to the client. */
  readonly detail?: string;

  constructor(code: AIErrorCode, message: string, detail?: string) {
    super(message);
    this.detail = detail;
    this.name = "AIServiceError";
    this.code = code;
    this.retryable = RETRYABLE.has(code);
  }
}

export function isAIServiceError(error: unknown): error is AIServiceError {
  return error instanceof AIServiceError;
}
