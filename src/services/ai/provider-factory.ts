import type { AIProvider } from "@/core/ai/types";
import {
  DEFAULT_ANTHROPIC_MODEL,
  createAnthropicProvider,
} from "./anthropic-provider";
import { createDemoProvider } from "./demo-provider";

/*
 * Provider selection, from server-side environment variables only:
 *   COMPOFORGE_AI_PROVIDER   "anthropic" | "demo"  (default: anthropic when a
 *                            key is present, otherwise demo)
 *   ANTHROPIC_API_KEY        credentials for the Anthropic provider
 *   COMPOFORGE_AI_MODEL      model id (default claude-opus-5-5)
 *   COMPOFORGE_AI_EFFORT     low | medium | high | xhigh | max
 * None of these reach the browser.
 */

export type AIProviderKind = "anthropic" | "demo";

const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;

export function resolveProviderKind(
  env: Record<string, string | undefined> = process.env,
): AIProviderKind {
  const forced = env.COMPOFORGE_AI_PROVIDER?.trim().toLowerCase();
  if (forced === "demo") return "demo";
  if (forced === "anthropic") return "anthropic";
  return env.ANTHROPIC_API_KEY?.trim() ? "anthropic" : "demo";
}

export function createConfiguredProvider(
  env: Record<string, string | undefined> = process.env,
): AIProvider {
  if (resolveProviderKind(env) === "demo") return createDemoProvider();

  const model = env.COMPOFORGE_AI_MODEL?.trim() || DEFAULT_ANTHROPIC_MODEL;
  const configuredEffort = env.COMPOFORGE_AI_EFFORT?.trim().toLowerCase();
  const effort = EFFORTS.find((e) => e === configuredEffort);
  return createAnthropicProvider({
    apiKey: env.ANTHROPIC_API_KEY?.trim() || undefined,
    model,
    // Effort is only known to be accepted by the default model.
    effort:
      effort ?? (model === DEFAULT_ANTHROPIC_MODEL ? "medium" : undefined),
  });
}
