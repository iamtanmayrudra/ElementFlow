import { describe, expect, it } from "vitest";
import { AIServiceError } from "@/core/ai/errors";
import { createAIComponentService } from "@/core/ai/service";
import type { AIComponentService } from "@/core/ai/types";
import { parseComponentDocument } from "@/core/schema/component.schema";
import { heroSectionDocument } from "@/features/component-library/templates/sample-documents";
import { createDemoProvider } from "@/services/ai/demo-provider";
import { resolveProviderKind } from "@/services/ai/provider-factory";
import { createRateLimiter } from "@/services/ai/rate-limit";
import {
  handleAIRequest,
  type HandlerDependencies,
} from "@/services/ai/request-handler";

describe("rate limiter", () => {
  it("allows up to the limit, then reports when to retry", () => {
    let now = 0;
    const limiter = createRateLimiter({
      limit: 2,
      windowMs: 10_000,
      now: () => now,
    });
    expect(limiter.check("a").ok).toBe(true);
    expect(limiter.check("a").ok).toBe(true);
    const blocked = limiter.check("a");
    expect(blocked).toEqual({ ok: false, retryAfterSeconds: 10 });

    now = 4_000;
    expect(limiter.check("a")).toEqual({ ok: false, retryAfterSeconds: 6 });
  });

  it("slides the window and tracks keys separately", () => {
    let now = 0;
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: 1_000,
      now: () => now,
    });
    expect(limiter.check("a").ok).toBe(true);
    expect(limiter.check("b").ok).toBe(true);
    expect(limiter.check("a").ok).toBe(false);
    now = 1_001;
    expect(limiter.check("a").ok).toBe(true);
  });
});

describe("provider selection", () => {
  it("uses the demo provider unless credentials or an explicit choice exist", () => {
    expect(resolveProviderKind({})).toBe("demo");
    expect(resolveProviderKind({ ANTHROPIC_API_KEY: "  " })).toBe("demo");
    expect(resolveProviderKind({ ANTHROPIC_API_KEY: "sk-test" })).toBe(
      "anthropic",
    );
    expect(
      resolveProviderKind({
        ANTHROPIC_API_KEY: "sk-test",
        COMPOFORGE_AI_PROVIDER: "demo",
      }),
    ).toBe("demo");
    expect(resolveProviderKind({ COMPOFORGE_AI_PROVIDER: "ANTHROPIC" })).toBe(
      "anthropic",
    );
  });
});

// ── HTTP handler ───────────────────────────────────────────────────────────

function deps(
  overrides: Partial<HandlerDependencies> = {},
): HandlerDependencies & {
  logs: Record<string, unknown>[];
} {
  const logs: Record<string, unknown>[] = [];
  const service = createAIComponentService(createDemoProvider());
  return {
    getService: () => service,
    limiter: createRateLimiter({ limit: 100, windowMs: 60_000 }),
    authenticate: async () => ({ id: "user-1", name: "Test", email: "t@example.com", plan: "free" }),
    log: (entry) => logs.push(entry),
    ...overrides,
    logs,
  };
}

function post(
  body: unknown,
  init: { type?: string; headers?: Record<string, string> } = {},
) {
  return new Request("http://localhost/api/ai/generate", {
    method: "POST",
    headers: {
      "content-type": init.type ?? "application/json",
      ...init.headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("AI request handler", () => {
  it("generates a validated document", async () => {
    const d = deps();
    const response = await handleAIRequest(
      post({ prompt: "a pricing section" }),
      "generate",
      d,
    );
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.ok).toBe(true);
    expect(json.provider).toBe("demo");
    expect(parseComponentDocument(json.document).success).toBe(true);
  });

  it("modifies with a patch (not a replacement document)", async () => {
    const response = await handleAIRequest(
      post({ instruction: "remove the badge", document: heroSectionDocument }),
      "modify",
      deps(),
    );
    const json = await response.json();
    expect(response.status).toBe(200);
    expect(json.patch.operations[0]).toEqual({
      op: "removeNode",
      id: "hero-badge",
    });
    expect(json.document).toBeUndefined();
  });

  it("logs usage without prompts or documents", async () => {
    const d = deps();
    await handleAIRequest(
      post({ prompt: "very private launch plan" }),
      "generate",
      d,
    );
    expect(d.logs).toHaveLength(1);
    expect(d.logs[0]).toMatchObject({
      event: "ai_request",
      endpoint: "generate",
      provider: "demo",
    });
    expect(JSON.stringify(d.logs)).not.toContain("private");
  });

  it("rejects bad requests with 400", async () => {
    const d = deps();
    const cases: Request[] = [
      post({ prompt: "hello there" }, { type: "text/plain" }),
      post("{not json"),
      post({ wrong: 1 }),
      post({ prompt: "x".repeat(450_000) }),
      post({ prompt: "x" }), // too short
    ];
    for (const request of cases) {
      const response = await handleAIRequest(request, "generate", d);
      expect(response.status).toBe(400);
      expect((await response.json()).ok).toBe(false);
    }
  });

  it("rate limits per client with Retry-After", async () => {
    const d = deps({
      limiter: createRateLimiter({ limit: 1, windowMs: 60_000 }),
    });
    const request = () =>
      post(
        { prompt: "a pricing section" },
        { headers: { "x-forwarded-for": "9.9.9.9, 10.0.0.1" } },
      );
    expect((await handleAIRequest(request(), "generate", d)).status).toBe(200);
    const blocked = await handleAIRequest(request(), "generate", d);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);

    const other = post(
      { prompt: "a pricing section" },
      { headers: { "x-forwarded-for": "8.8.8.8" } },
    );
    expect((await handleAIRequest(other, "generate", d)).status).toBe(200);
  });

  it("maps service errors to statuses with safe messages", async () => {
    const failing: AIComponentService = {
      generate: () =>
        Promise.reject(
          new AIServiceError(
            "not_configured",
            "Not set up.",
            "key sk-ant-SECRET rejected",
          ),
        ),
      modify: () => Promise.reject(new AIServiceError("timeout", "Too slow.")),
    };
    const d = deps({ getService: () => failing });

    const a = await handleAIRequest(
      post({ prompt: "a pricing section" }),
      "generate",
      d,
    );
    expect(a.status).toBe(503);
    expect(await a.json()).toEqual({
      ok: false,
      error: {
        code: "not_configured",
        message: "Not set up.",
        retryable: false,
      },
    });
    // The technical detail is logged server-side but never returned.
    expect(JSON.stringify(d.logs)).toContain("rejected");

    const b = await handleAIRequest(
      post({ instruction: "do it", document: heroSectionDocument }),
      "modify",
      d,
    );
    expect(b.status).toBe(504);
  });

  it("hides unexpected failures", async () => {
    const exploding: AIComponentService = {
      generate: () => Promise.reject(new Error("db password hunter2")),
      modify: () => Promise.reject(new Error("boom")),
    };
    const original = console.error;
    console.error = () => {};
    try {
      const response = await handleAIRequest(
        post({ prompt: "a pricing section" }),
        "generate",
        deps({ getService: () => exploding }),
      );
      expect(response.status).toBe(502);
      expect(JSON.stringify(await response.json())).not.toContain("hunter2");
    } finally {
      console.error = original;
    }
  });
});
