import { describe, expect, it } from "vitest";
import { createNode } from "@/core/editor/node-factory";
import {
  MAX_NODE_COUNT,
  MAX_TREE_DEPTH,
  parseComponentDocument,
} from "@/core/schema/component.schema";
import type { ComponentNode } from "@/core/schema/node.schema";
import { SAMPLE_DOCUMENTS } from "@/features/component-library/templates/sample-documents";

/** Minimal untrusted-looking document: no tokens/breakpoints, like AI output. */
function rawDoc(root: unknown) {
  return { id: "doc-1", schemaVersion: 1, name: "Test", root };
}

function section(children: ComponentNode[] = [], id = "root"): ComponentNode {
  return { ...createNode("section", { id }), children };
}

function messages(result: ReturnType<typeof parseComponentDocument>): string {
  if (result.success) return "";
  return "issues" in result.error
    ? result.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("\n")
    : result.error.message;
}

describe("component document schema", () => {
  it.each(SAMPLE_DOCUMENTS.map((doc) => [doc.id, doc] as const))(
    "accepts the %s fixture",
    (_id, doc) => {
      const result = parseComponentDocument(doc);
      expect(messages(result)).toBe("");
      expect(result.success).toBe(true);
    },
  );

  it("fills in default tokens and breakpoints", () => {
    const result = parseComponentDocument(rawDoc(section()));
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.tokens.colors).toEqual({});
    expect(result.data.breakpoints).toEqual({
      desktop: 1440,
      tablet: 768,
      mobile: 375,
    });
  });

  it("rejects a non-object input", () => {
    expect(parseComponentDocument(null).success).toBe(false);
    expect(parseComponentDocument("nope").success).toBe(false);
  });

  it("rejects unsupported schema versions", () => {
    const result = parseComponentDocument({
      ...rawDoc(section()),
      schemaVersion: 2,
    });
    expect(result.success).toBe(false);
  });

  it("rejects unregistered node types", () => {
    const root = {
      ...section(),
      children: [{ ...createNode("paragraph", { id: "x" }), type: "script" }],
    };
    expect(parseComponentDocument(rawDoc(root)).success).toBe(false);
  });

  it("rejects duplicate node ids", () => {
    const root = section([
      createNode("paragraph", { id: "dup" }),
      createNode("paragraph", { id: "dup" }),
    ]);
    const result = parseComponentDocument(rawDoc(root));
    expect(result.success).toBe(false);
    expect(messages(result)).toContain('Duplicate node id "dup"');
  });

  it("rejects children on leaf nodes", () => {
    const leaf = {
      ...createNode("paragraph", { id: "p" }),
      children: [createNode("badge", { id: "b" })],
    };
    const result = parseComponentDocument(rawDoc(section([leaf])));
    expect(messages(result)).toContain("cannot contain children");
  });

  it("rejects invalid or unknown props", () => {
    const heading = createNode("heading", { id: "h", props: { level: 9 } });
    expect(parseComponentDocument(rawDoc(section([heading]))).success).toBe(
      false,
    );

    const extra = createNode("paragraph", {
      id: "p",
      props: { onClick: "alert(1)" },
    });
    expect(parseComponentDocument(rawDoc(section([extra]))).success).toBe(
      false,
    );
  });

  it.each([
    [
      "javascript: link",
      createNode("link", { id: "l", props: { href: "javascript:alert(1)" } }),
    ],
    [
      "whitespace-obfuscated link",
      createNode("link", { id: "l", props: { href: "java\nscript:alert(1)" } }),
    ],
    [
      "protocol-relative link",
      createNode("link", { id: "l", props: { href: "//evil.example" } }),
    ],
    [
      "data: image",
      createNode("image", {
        id: "i",
        props: { src: "data:image/svg+xml;base64,AAAA" },
      }),
    ],
    [
      "http image",
      createNode("image", {
        id: "i",
        props: { src: "http://example.com/a.png" },
      }),
    ],
  ])("rejects an unsafe URL: %s", (_label, node) => {
    expect(parseComponentDocument(rawDoc(section([node]))).success).toBe(false);
  });

  it("accepts safe URLs", () => {
    const nodes = [
      createNode("link", {
        id: "a",
        props: { href: "https://example.com/x?y=1" },
      }),
      createNode("link", { id: "b", props: { href: "mailto:hi@example.com" } }),
      createNode("link", { id: "c", props: { href: "/pricing#top" } }),
      createNode("image", {
        id: "d",
        props: { src: "https://cdn.example.com/a.png" },
      }),
    ];
    expect(messages(parseComponentDocument(rawDoc(section(nodes))))).toBe("");
  });

  it("rejects unknown style properties and unsafe style values", () => {
    const unknownProp = createNode("paragraph", { id: "a" });
    // A harmless value, so only the property name can cause the rejection.
    (unknownProp.styles.base as Record<string, string>).behavior = "none";
    expect(parseComponentDocument(rawDoc(section([unknownProp]))).success).toBe(
      false,
    );

    for (const value of [
      "url(https://evil.example/x.png)",
      "red; position: fixed",
      "expression(alert(1))",
    ]) {
      const node = createNode("paragraph", {
        id: "b",
        styles: { color: value },
      });
      expect(parseComponentDocument(rawDoc(section([node]))).success).toBe(
        false,
      );
    }
  });

  it("validates design-token references", () => {
    const node = createNode("paragraph", {
      id: "t",
      styles: { color: "token(colors.missing)" },
    });
    const result = parseComponentDocument(rawDoc(section([node])));
    expect(messages(result)).toContain('Unknown design token "colors.missing"');

    const ok = parseComponentDocument({
      ...rawDoc(section([node])),
      tokens: { colors: { missing: "#fff" } },
    });
    expect(ok.success).toBe(true);
  });

  it("requires breakpoint widths to decrease", () => {
    const result = parseComponentDocument({
      ...rawDoc(section()),
      breakpoints: { desktop: 800, tablet: 900, mobile: 375 },
    });
    expect(result.success).toBe(false);
  });

  it("rejects over-deep trees before the recursive parse", () => {
    let node: unknown = { id: "leaf", children: [] };
    for (let i = 0; i < MAX_TREE_DEPTH + 5; i++)
      node = { id: `n${i}`, children: [node] };
    const result = parseComponentDocument(rawDoc(node));
    expect(result.success).toBe(false);
    expect(messages(result)).toContain("nested deeper");
  });

  it("rejects trees with too many nodes", () => {
    const children = Array.from({ length: MAX_NODE_COUNT + 1 }, (_, i) =>
      createNode("divider", { id: `d${i}` }),
    );
    const result = parseComponentDocument(rawDoc(section(children)));
    expect(result.success).toBe(false);
    expect(messages(result)).toContain("more than");
  });
});
