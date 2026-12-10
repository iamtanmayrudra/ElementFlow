import { describe, expect, it } from "vitest";
import { createAIComponentService } from "@/core/ai/service";
import { createDemoProvider } from "@/services/ai/demo-provider";
import { handleAIRequest, type HandlerDependencies } from "@/services/ai/request-handler";
import { createRateLimiter } from "@/services/ai/rate-limit";

function deps(authenticated: boolean) {
  let providerCalls = 0;
  const service = createAIComponentService(createDemoProvider());
  const wrapped = {
    generate: async (...args: Parameters<typeof service.generate>) => {
      providerCalls += 1;
      return service.generate(...args);
    },
    modify: service.modify,
  };
  const d: HandlerDependencies = {
    getService: () => wrapped as unknown as ReturnType<typeof createAIComponentService>,
    limiter: createRateLimiter({ limit: 100, windowMs: 60_000 }),
    authenticate: async () =>
      authenticated ? { id: "user-1", name: "Test", email: "t@example.com", plan: "free" } : null,
    log: () => undefined,
  };
  return { d, calls: () => providerCalls };
}

const request = () =>
  new Request("http://localhost/api/ai/generate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prompt: "A pricing card" }),
  });

describe("AI endpoints require a session", () => {
  it("answers 401 and never calls the model for anonymous requests", async () => {
    const { d, calls } = deps(false);
    const response = await handleAIRequest(request(), "generate", d);
    expect(response.status).toBe(401);
    expect(calls()).toBe(0);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("unauthorized");
  });

  it("serves a signed-in user", async () => {
    const { d, calls } = deps(true);
    const response = await handleAIRequest(request(), "generate", d);
    expect(response.status).toBe(200);
    expect(calls()).toBe(1);
  });
});
