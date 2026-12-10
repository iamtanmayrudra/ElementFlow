import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_ANTHROPIC_MODEL,
  createAnthropicProvider,
} from "@/services/ai/anthropic-provider";

/** The error a promise rejects with (fails the test if it resolves). */
async function rejection(
  promise: Promise<unknown>,
): Promise<Error & { code?: string }> {
  try {
    await promise;
  } catch (error) {
    return error as Error & { code?: string };
  }
  throw new Error("Expected the promise to reject.");
}

type CreateArgs = [Record<string, unknown>, { signal?: AbortSignal }];

/** A fake client whose `messages.create` yields `result` (or throws it). */
function fakeClient(result: unknown) {
  const calls: CreateArgs[] = [];
  const client = {
    messages: {
      create: async (...args: CreateArgs) => {
        calls.push(args);
        if (result instanceof Error) throw result;
        return result;
      },
    },
  } as unknown as Pick<Anthropic, "messages">;
  return { client, calls };
}

const OK = {
  stop_reason: "end_turn",
  content: [
    { type: "thinking", thinking: "" },
    { type: "text", text: '{"a":' },
    { type: "text", text: "1}" },
  ],
  usage: { input_tokens: 120, output_tokens: 30 },
};

const request = {
  system: "SYSTEM",
  messages: [{ role: "user" as const, content: "hi" }],
};

describe("Anthropic provider", () => {
  it("sends the prompt to the configured model and joins the text blocks", async () => {
    const { client, calls } = fakeClient(OK);
    const controller = new AbortController();
    const provider = createAnthropicProvider({ client, effort: "medium" });

    const result = await provider.complete({
      ...request,
      signal: controller.signal,
    });

    expect(result).toEqual({
      text: '{"a":1}',
      usage: { inputTokens: 120, outputTokens: 30 },
    });
    const [params, options] = calls[0];
    expect(params).toMatchObject({
      model: DEFAULT_ANTHROPIC_MODEL,
      system: "SYSTEM",
      messages: request.messages,
      output_config: { effort: "medium" },
    });
    expect(params.max_tokens).toBeGreaterThan(1000);
    expect(options.signal).toBe(controller.signal);
    // Deprecated / rejected parameters must not be sent.
    expect(params).not.toHaveProperty("temperature");
    expect(params).not.toHaveProperty("thinking");
  });

  it("omits effort unless configured, and honours the model override", async () => {
    const { client, calls } = fakeClient(OK);
    await createAnthropicProvider({ client, model: "custom-model" }).complete(
      request,
    );
    expect(calls[0][0].model).toBe("custom-model");
    expect(calls[0][0]).not.toHaveProperty("output_config");
  });

  it("reports refusals and truncated output as user-safe errors", async () => {
    const refused = createAnthropicProvider({
      client: fakeClient({
        ...OK,
        stop_reason: "refusal",
        stop_details: { category: "cyber" },
      }).client,
    });
    await expect(refused.complete(request)).rejects.toMatchObject({
      code: "refused",
    });

    const truncated = createAnthropicProvider({
      client: fakeClient({ ...OK, stop_reason: "max_tokens" }).client,
    });
    await expect(truncated.complete(request)).rejects.toMatchObject({
      code: "invalid_output",
    });
  });

  const failures: Array<[string, Error, string]> = [
    [
      "rate limits",
      new Anthropic.RateLimitError(429, {}, "slow", new Headers()),
      "rate_limited",
    ],
    [
      "bad credentials",
      new Anthropic.AuthenticationError(
        401,
        {},
        "bad key sk-ant-SECRET",
        new Headers(),
      ),
      "not_configured",
    ],
    [
      "permission errors",
      new Anthropic.PermissionDeniedError(403, {}, "nope", new Headers()),
      "not_configured",
    ],
    [
      "server errors",
      new Anthropic.InternalServerError(500, {}, "oops", new Headers()),
      "provider_unavailable",
    ],
    ["timeouts", new Anthropic.APIConnectionTimeoutError(), "timeout"],
    [
      "connection failures",
      new Anthropic.APIConnectionError({ message: "ECONNRESET internal-host" }),
      "provider_unavailable",
    ],
    ["aborts", new Anthropic.APIUserAbortError(), "aborted"],
    [
      "unknown failures",
      new Error("kaboom internal-host"),
      "provider_unavailable",
    ],
  ];

  for (const [label, error, code] of failures) {
    it(`maps ${label} to "${code}" without leaking details`, async () => {
      const provider = createAnthropicProvider({
        client: fakeClient(error).client,
      });
      const thrown = await rejection(provider.complete(request));
      expect(thrown).toMatchObject({ name: "AIServiceError", code });
      expect(thrown.message).not.toMatch(/SECRET|internal-host|kaboom/);
    });
  }
});
