import { describe, expect, it } from "vitest";
import { AIServiceError } from "@/core/ai/errors";
import { applyPatch } from "@/core/ai/patch";
import { MAX_PROMPT_LENGTH, createAIComponentService } from "@/core/ai/service";
import type { AICompletionRequest, AIProvider } from "@/core/ai/types";
import { findNode, walkTree } from "@/core/editor/tree-operations";
import { parseComponentDocument } from "@/core/schema/component.schema";
import { heroSectionDocument } from "@/features/component-library/templates/sample-documents";
import { createDemoProvider } from "@/services/ai/demo-provider";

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

/** A provider that replays scripted replies and records what it was sent. */
function scripted(replies: Array<string | Error>) {
  const calls: AICompletionRequest[] = [];
  const provider: AIProvider = {
    name: "scripted",
    async complete(request) {
      calls.push({ ...request, messages: [...request.messages] });
      const next = replies[Math.min(calls.length - 1, replies.length - 1)];
      if (next instanceof Error) throw next;
      return { text: next, usage: { inputTokens: 10, outputTokens: 5 } };
    },
  };
  return { provider, calls };
}

const VALID_DOC = JSON.stringify({
  name: "Test card",
  summary: "Built a card.",
  tokens: { colors: { brand: "#ff0000" } },
  root: {
    type: "section",
    children: [
      {
        type: "heading",
        props: { text: "Hello", level: 1 },
        styles: { base: { color: "token(colors.brand)" } },
      },
    ],
  },
});

describe("generate", () => {
  it("returns a validated document that opens in the editor", async () => {
    const { provider, calls } = scripted([VALID_DOC]);
    const result =
      await createAIComponentService(provider).generate("a hello card");

    expect(parseComponentDocument(result.document).success).toBe(true);
    expect(result.document.name).toBe("Test card");
    expect(result.document.id).toMatch(/^ai-/);
    expect(result.document.tokens.colors.brand).toBe("#ff0000");
    expect(result.document.tokens.colors.primary).toBeDefined(); // base palette kept
    expect(result.summary).toBe("Built a card.");
    expect(result.attempts).toBe(1);
    expect(result.usage).toEqual({ inputTokens: 10, outputTokens: 5 });
    expect(calls[0].messages[0].content).toContain("<user_request>");
  });

  it("repairs invalid JSON using the validation problem", async () => {
    const { provider, calls } = scripted(["not json at all", VALID_DOC]);
    const result =
      await createAIComponentService(provider).generate("a hello card");
    expect(result.attempts).toBe(2);
    expect(result.usage.inputTokens).toBe(20);
    const repair = calls[1].messages.at(-1)!;
    expect(repair.role).toBe("user");
    expect(repair.content).toContain("could not be used");
  });

  it("feeds schema errors back to the model", async () => {
    const bad = JSON.stringify({
      root: {
        type: "section",
        children: [{ type: "heading", props: { text: "", level: 9 } }],
      },
    });
    const { provider, calls } = scripted([bad, VALID_DOC]);
    await createAIComponentService(provider).generate("a hello card");
    expect(calls[1].messages.at(-1)!.content).toMatch(/level|text/);
  });

  it("feeds unknown node types and unknown tokens back too", async () => {
    const unknownType = JSON.stringify({ root: { type: "marquee" } });
    const unknownToken = JSON.stringify({
      root: {
        type: "section",
        styles: { base: { color: "token(colors.ghost)" } },
      },
    });
    const { provider, calls } = scripted([
      unknownType,
      unknownToken,
      VALID_DOC,
    ]);
    const result =
      await createAIComponentService(provider).generate("a hello card");
    expect(result.attempts).toBe(3);
    expect(calls[1].messages.at(-1)!.content).toContain(
      "not a supported node type",
    );
    expect(calls[2].messages.at(-1)!.content).toContain("colors.ghost");
  });

  it("gives up after the bounded number of attempts", async () => {
    const { provider, calls } = scripted(["nope"]);
    await expect(
      createAIComponentService(provider).generate("a hello card"),
    ).rejects.toMatchObject({
      code: "invalid_output",
      retryable: true,
    });
    expect(calls).toHaveLength(3);
  });

  it("respects a custom attempt budget", async () => {
    const { provider, calls } = scripted(["nope"]);
    await expect(
      createAIComponentService(provider, { maxAttempts: 1 }).generate(
        "a hello card",
      ),
    ).rejects.toMatchObject({ code: "invalid_output" });
    expect(calls).toHaveLength(1);
  });

  it("does not leak model output in the error message", async () => {
    const { provider } = scripted(["SECRET-ish model output"]);
    const error = await rejection(
      createAIComponentService(provider).generate("a hello card"),
    );
    expect(error.message).not.toContain("SECRET");
  });

  it("validates the prompt before calling the provider", async () => {
    const { provider, calls } = scripted([VALID_DOC]);
    const service = createAIComponentService(provider);
    await expect(service.generate("  ")).rejects.toMatchObject({
      code: "invalid_request",
    });
    await expect(
      service.generate("x".repeat(MAX_PROMPT_LENGTH + 1)),
    ).rejects.toMatchObject({
      code: "invalid_request",
    });
    await expect(
      service.generate(42 as unknown as string),
    ).rejects.toMatchObject({
      code: "invalid_request",
    });
    expect(calls).toHaveLength(0);
  });

  it("passes provider errors through and wraps unknown ones", async () => {
    const known = scripted([new AIServiceError("rate_limited", "slow down")]);
    await expect(
      createAIComponentService(known.provider).generate("a hello card"),
    ).rejects.toMatchObject({
      code: "rate_limited",
    });

    const unknown = scripted([new Error("ECONNRESET secret-host")]);
    const error = await rejection(
      createAIComponentService(unknown.provider).generate("a hello card"),
    );
    expect(error.code).toBe("provider_unavailable");
    expect(error.message).not.toContain("secret-host");
  });

  it("stops when the signal is already aborted", async () => {
    const { provider, calls } = scripted([VALID_DOC]);
    const controller = new AbortController();
    controller.abort();
    await expect(
      createAIComponentService(provider).generate("a hello card", {
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ code: "aborted" });
    expect(calls).toHaveLength(0);
  });
});

describe("modify", () => {
  const doc = heroSectionDocument;
  const PATCH = JSON.stringify({
    summary: "Retitled the hero.",
    operations: [
      { op: "updateNode", id: "hero-title", props: { text: "Fresh title" } },
    ],
  });

  it("returns a patch that applies to the document it was made for", async () => {
    const { provider, calls } = scripted([PATCH]);
    const result = await createAIComponentService(provider).modify(
      doc,
      "retitle",
      {
        selectedNodeId: "hero-title",
      },
    );
    expect(result.summary).toBe("Retitled the hero.");
    expect(findNode(result.document.root, "hero-title")!.props.text).toBe(
      "Fresh title",
    );

    const applied = applyPatch(doc, result.patch);
    expect(
      applied.ok && findNode(applied.value.root, "hero-title")!.props.text,
    ).toBe("Fresh title");

    const sent = calls[0].messages[0].content;
    expect(sent).toContain("<selected_node_id>hero-title</selected_node_id>");
    expect(sent).toContain("<instruction>");
    expect(sent).toContain('"hero-title"');
  });

  it("ignores a selection that does not exist", async () => {
    const { provider, calls } = scripted([PATCH]);
    await createAIComponentService(provider).modify(doc, "retitle", {
      selectedNodeId: "ghost",
    });
    expect(calls[0].messages[0].content).not.toContain("selected_node_id");
  });

  it("repairs a patch that does not apply", async () => {
    const broken = JSON.stringify({
      operations: [{ op: "removeNode", id: "no-such-node" }],
    });
    const { provider, calls } = scripted([broken, PATCH]);
    const result = await createAIComponentService(provider).modify(
      doc,
      "retitle",
    );
    expect(result.attempts).toBe(2);
    expect(calls[1].messages.at(-1)!.content).toContain("no-such-node");
  });

  it("reports an empty patch as unsupported, with the model's explanation", async () => {
    const { provider } = scripted([
      JSON.stringify({ summary: "I cannot add video.", operations: [] }),
    ]);
    await expect(
      createAIComponentService(provider).modify(doc, "add a video"),
    ).rejects.toMatchObject({
      code: "unsupported",
      message: "I cannot add video.",
    });
  });

  it("rejects an invalid or oversized document without calling the model", async () => {
    const { provider, calls } = scripted([PATCH]);
    const service = createAIComponentService(provider);
    await expect(
      service.modify({ nope: true } as never, "retitle"),
    ).rejects.toMatchObject({ code: "invalid_request" });
    expect(calls).toHaveLength(0);
  });
});

// ── The demo provider, through the same pipeline a real model uses ─────────

describe("demo provider", () => {
  const service = createAIComponentService(createDemoProvider());

  const prompts = [
    "a pricing section for a design tool",
    "login form for my banking app",
    "sign up page for a fitness club",
    "contact form for a bakery",
    "newsletter subscription box",
    "features of a password manager",
    "customer testimonials for a yoga studio",
    "landing hero for a coffee subscription in orange",
    "dark mode hero for a security product",
    "ok",
  ];

  for (const prompt of prompts.slice(0, -1)) {
    it(`generates a valid document for "${prompt}"`, async () => {
      const result = await service.generate(prompt);
      expect(parseComponentDocument(result.document).success).toBe(true);
      expect(result.attempts).toBe(1); // no repair needed
      expect(result.provider).toBe("demo");
      expect(result.summary).toContain("demo mode");
      let nodes = 0;
      walkTree(result.document.root, () => {
        nodes += 1;
      });
      expect(nodes).toBeGreaterThan(3);
    });
  }

  it("rejects prompts that are too short", async () => {
    await expect(service.generate("ok")).rejects.toMatchObject({
      code: "invalid_request",
    });
  });

  it("uses the requested accent colour and responsive overrides", async () => {
    const { document } = await service.generate("a pricing section in green");
    expect(document.tokens.colors.primary).toBe("#16a34a");
    const grid = findNode(
      document.root,
      document.root.children.find((c) => c.type === "grid")!.id,
    )!;
    expect(grid.styles.responsive?.mobile?.gridTemplateColumns).toBe("1fr");
  });

  describe("modify", () => {
    const run = (instruction: string, selectedNodeId?: string) =>
      service.modify(heroSectionDocument, instruction, { selectedNodeId });

    it("changes text", async () => {
      const result = await run('change the heading to "Ship faster"');
      expect(findNode(result.document.root, "hero-title")!.props.text).toBe(
        "Ship faster",
      );
    });

    it("adds an element to the selected container", async () => {
      const result = await run("add a divider", "hero-root");
      expect(result.document.root.children.at(-1)!.type).toBe("divider");
    });

    it("removes an element by type", async () => {
      const result = await run("remove the badge");
      expect(findNode(result.document.root, "hero-badge")).toBeNull();
    });

    it("sets colours", async () => {
      const result = await run("make the background blue", "hero-root");
      expect(result.document.root.styles.base.backgroundColor).toBe("#2563eb");
    });

    it("scales font sizes", async () => {
      const before = Number.parseFloat(
        String(
          findNode(heroSectionDocument.root, "hero-title")!.styles.base
            .fontSize,
        ),
      );
      const result = await run("make the heading bigger");
      const after = Number.parseFloat(
        String(
          findNode(result.document.root, "hero-title")!.styles.base.fontSize,
        ),
      );
      expect(after).toBeGreaterThan(before);
    });

    it("writes mobile overrides for stacking", async () => {
      const result = await run("stack everything in one column on mobile");
      let overridden = 0;
      walkTree(result.document.root, (node) => {
        if (node.styles.responsive?.mobile?.gridTemplateColumns === "1fr")
          overridden += 1;
      });
      expect(overridden).toBeGreaterThan(0);
    });

    it("says what it cannot do", async () => {
      await expect(run("translate this into French")).rejects.toMatchObject({
        code: "unsupported",
        message: expect.stringContaining("Demo mode only understands"),
      });
    });
  });
});
