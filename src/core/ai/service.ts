import { createNodeId } from "../editor/node-factory";
import { findNode } from "../editor/tree-operations";
import { DEFAULT_BREAKPOINT_WIDTHS } from "../schema/breakpoint";
import {
  parseComponentDocument,
  type ComponentDocument,
} from "../schema/component.schema";
import { CURRENT_SCHEMA_VERSION } from "../schema/schema-version";
import { DraftError, materializeNode } from "./draft";
import { AIServiceError, isAIServiceError } from "./errors";
import { formatIssues } from "./format-issues";
import { extractJson } from "./json";
import { applyPatch, resolvePatch } from "./patch";
import {
  buildGenerateSystemPrompt,
  buildGenerateUserMessage,
  buildModifySystemPrompt,
  buildModifyUserMessage,
  buildRepairMessage,
} from "./prompt-builder";
import type {
  AIComponentService,
  AIMessage,
  AIProvider,
  AIUsage,
  GenerateResult,
  ModifyResult,
} from "./types";

export const MIN_PROMPT_LENGTH = 3;
export const MAX_PROMPT_LENGTH = 1000;
/** Upper bound on the serialized document sent to the model. */
export const MAX_DOCUMENT_JSON_LENGTH = 200_000;
/** One model call plus up to two repair attempts. */
export const DEFAULT_MAX_ATTEMPTS = 3;

/** Starting palette for generated components; the model may override it. */
const BASE_TOKENS = {
  colors: {
    primary: "#4f46e5",
    surface: "#f5f3ff",
    text: "#111827",
    muted: "#6b7280",
  },
};

export interface AIServiceOptions {
  maxAttempts?: number;
}

function validateText(
  value: unknown,
  label: string,
): { ok: true; text: string } | { ok: false; error: AIServiceError } {
  if (typeof value !== "string") {
    return {
      ok: false,
      error: new AIServiceError("invalid_request", `${label} is required.`),
    };
  }
  const text = value.trim();
  if (text.length < MIN_PROMPT_LENGTH) {
    return {
      ok: false,
      error: new AIServiceError(
        "invalid_request",
        `${label} must be at least ${MIN_PROMPT_LENGTH} characters.`,
      ),
    };
  }
  if (text.length > MAX_PROMPT_LENGTH) {
    return {
      ok: false,
      error: new AIServiceError(
        "invalid_request",
        `${label} must be ${MAX_PROMPT_LENGTH} characters or fewer.`,
      ),
    };
  }
  return { ok: true, text };
}

function buildDocument(
  value: unknown,
  fallbackName: string,
):
  | { ok: true; document: ComponentDocument; summary: string }
  | {
      ok: false;
      problems: string;
    } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { ok: false, problems: "- (root): must be a JSON object." };
  }
  const draft = value as Record<string, unknown>;

  let root;
  try {
    root = materializeNode(draft.root, "root");
  } catch (error) {
    if (error instanceof DraftError) {
      return { ok: false, problems: `- ${error.message}` };
    }
    throw error;
  }

  const modelTokens =
    typeof draft.tokens === "object" && draft.tokens !== null
      ? (draft.tokens as Record<string, unknown>)
      : {};
  const tokens = { ...BASE_TOKENS } as Record<string, unknown>;
  for (const [group, entries] of Object.entries(modelTokens)) {
    tokens[group] =
      typeof entries === "object" && entries !== null
        ? { ...(BASE_TOKENS as Record<string, object>)[group], ...entries }
        : entries;
  }

  const now = new Date().toISOString();
  const name =
    typeof draft.name === "string" && draft.name.trim()
      ? draft.name.trim().slice(0, 100)
      : fallbackName;

  const parsed = parseComponentDocument({
    id: `ai-${createNodeId().slice(2)}`,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    name,
    root,
    tokens,
    breakpoints: { ...DEFAULT_BREAKPOINT_WIDTHS },
    createdAt: now,
    updatedAt: now,
  });
  if (!parsed.success) {
    return { ok: false, problems: formatIssues(parsed.error) };
  }

  const summary =
    typeof draft.summary === "string" && draft.summary.trim()
      ? draft.summary.trim().slice(0, 300)
      : `Created "${parsed.data.name}".`;
  return { ok: true, document: parsed.data, summary };
}

function fallbackNameFor(prompt: string): string {
  const words = prompt.replace(/\s+/g, " ").split(" ").slice(0, 5).join(" ");
  const name = words.charAt(0).toUpperCase() + words.slice(1);
  return name.slice(0, 100) || "AI component";
}

export function createAIComponentService(
  provider: AIProvider,
  options: AIServiceOptions = {},
): AIComponentService {
  const maxAttempts = Math.max(1, options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS);

  /**
   * Call the model until `check` accepts its reply, feeding validation
   * problems back for a bounded number of repair attempts.
   */
  async function runWithRepair<T>(args: {
    system: string;
    first: string;
    signal?: AbortSignal;
    check: (value: unknown) =>
      | { ok: true; value: T }
      | {
          ok: false;
          problems: string;
        };
  }): Promise<{ value: T; attempts: number; usage: AIUsage }> {
    const messages: AIMessage[] = [{ role: "user", content: args.first }];
    const usage: AIUsage = { inputTokens: 0, outputTokens: 0 };
    let lastProblems = "";

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (args.signal?.aborted) {
        throw new AIServiceError("aborted", "The request was cancelled.");
      }

      let completion;
      try {
        completion = await provider.complete({
          system: args.system,
          messages,
          signal: args.signal,
        });
      } catch (error) {
        if (isAIServiceError(error)) throw error;
        if (args.signal?.aborted) {
          throw new AIServiceError("aborted", "The request was cancelled.");
        }
        throw new AIServiceError(
          "provider_unavailable",
          "The AI service is unavailable right now. Please try again.",
        );
      }
      usage.inputTokens += completion.usage?.inputTokens ?? 0;
      usage.outputTokens += completion.usage?.outputTokens ?? 0;

      let outcome: ReturnType<typeof args.check>;
      try {
        outcome = args.check(extractJson(completion.text));
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        outcome = { ok: false, problems: `- ${error.message}` };
      }
      if (outcome.ok) return { value: outcome.value, attempts: attempt, usage };

      lastProblems = outcome.problems;
      messages.push(
        { role: "assistant", content: completion.text.slice(0, 20_000) },
        { role: "user", content: buildRepairMessage(outcome.problems) },
      );
    }

    throw new AIServiceError(
      "invalid_output",
      "The AI could not produce a valid result. Try rephrasing your request or making it more specific.",
      lastProblems,
    );
  }

  return {
    async generate(prompt, callOptions = {}) {
      const checked = validateText(prompt, "The prompt");
      if (!checked.ok) throw checked.error;
      const fallbackName = fallbackNameFor(checked.text);

      const { value, attempts, usage } = await runWithRepair({
        system: buildGenerateSystemPrompt(),
        first: buildGenerateUserMessage(checked.text),
        signal: callOptions.signal,
        check: (raw) => {
          const built = buildDocument(raw, fallbackName);
          return built.ok
            ? { ok: true, value: built }
            : { ok: false, problems: built.problems };
        },
      });

      const result: GenerateResult = {
        document: value.document,
        summary: value.summary,
        provider: provider.name,
        attempts,
        usage,
      };
      return result;
    },

    async modify(document, instruction, callOptions = {}) {
      const checked = validateText(instruction, "The instruction");
      if (!checked.ok) throw checked.error;

      const validDocument = parseComponentDocument(document);
      if (!validDocument.success) {
        throw new AIServiceError(
          "invalid_request",
          "The component is not valid and cannot be modified.",
        );
      }
      const current = validDocument.data;

      const payload = {
        name: current.name,
        tokens: current.tokens,
        breakpoints: current.breakpoints,
        root: current.root,
      };
      if (JSON.stringify(payload).length > MAX_DOCUMENT_JSON_LENGTH) {
        throw new AIServiceError(
          "invalid_request",
          "This component is too large for AI editing. Select a smaller component.",
        );
      }
      const selectedNodeId =
        callOptions.selectedNodeId &&
        findNode(current.root, callOptions.selectedNodeId)
          ? callOptions.selectedNodeId
          : null;

      const { value, attempts, usage } = await runWithRepair({
        system: buildModifySystemPrompt(),
        first: buildModifyUserMessage({
          document: payload,
          instruction: checked.text,
          selectedNodeId,
        }),
        signal: callOptions.signal,
        check: (raw) => {
          const resolved = resolvePatch(raw);
          if (!resolved.ok) return { ok: false, problems: resolved.error };
          if (resolved.patch.operations.length === 0) {
            // A deliberate "nothing to do" is an answer, not a malformed reply.
            return {
              ok: true,
              value: {
                patch: resolved.patch,
                summary: resolved.summary ?? "",
                document: current,
              },
            };
          }
          const applied = applyPatch(current, resolved.patch);
          if (!applied.ok) return { ok: false, problems: `- ${applied.error}` };
          return {
            ok: true,
            value: {
              patch: resolved.patch,
              summary: resolved.summary ?? "Updated the component.",
              document: applied.value,
            },
          };
        },
      });

      if (value.patch.operations.length === 0) {
        throw new AIServiceError(
          "unsupported",
          value.summary ||
            "The AI did not find a change to make. Try describing the change differently.",
        );
      }

      const result: ModifyResult = {
        patch: value.patch,
        document: value.document,
        summary: value.summary,
        provider: provider.name,
        attempts,
        usage,
      };
      return result;
    },
  };
}
