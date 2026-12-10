import { describe, expect, it } from "vitest";
import {
  applyNodeChange,
  clearBreakpointOverrides,
  resolveDrop,
  resolveInsertPlacement,
  resolveSiblingMove,
  setBreakpointWidth,
} from "@/core/editor/commands";
import { createNode } from "@/core/editor/node-factory";
import { findNode, moveNode } from "@/core/editor/tree-operations";
import {
  parseComponentDocument,
  type ComponentDocument,
} from "@/core/schema/component.schema";
import type { ComponentNode } from "@/core/schema/node.schema";

function kids(node: ComponentNode, children: ComponentNode[]): ComponentNode {
  return { ...node, children };
}

function buildRoot(): ComponentNode {
  return kids(createNode("section", { id: "root" }), [
    kids(createNode("flex", { id: "row" }), [
      createNode("paragraph", { id: "a" }),
      createNode("paragraph", { id: "b" }),
      createNode("paragraph", { id: "c" }),
    ]),
    kids(createNode("card", { id: "card" }), []),
    createNode("divider", { id: "hr" }),
  ]);
}

function buildDoc(): ComponentDocument {
  const parsed = parseComponentDocument({
    id: "doc",
    schemaVersion: 1,
    name: "Doc",
    root: buildRoot(),
    tokens: { colors: { primary: "#4f46e5" } },
  });
  if (!parsed.success) throw new Error("fixture invalid");
  return parsed.data;
}

describe("applyNodeChange", () => {
  it("applies props, styles and name together", () => {
    const result = applyNodeChange(
      buildDoc(),
      "a",
      {
        name: "  Intro ",
        props: { text: "Hello" },
        styles: { color: "token(colors.primary)" },
      },
      "desktop",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const node = findNode(result.value.root, "a")!;
    expect(node.name).toBe("Intro");
    expect(node.props.text).toBe("Hello");
    expect(node.styles.base.color).toBe("token(colors.primary)");
  });

  it("writes to the active breakpoint layer", () => {
    const result = applyNodeChange(
      buildDoc(),
      "a",
      { styles: { fontSize: "12px" } },
      "mobile",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(findNode(result.value.root, "a")!.styles.responsive?.mobile).toEqual(
      { fontSize: "12px" },
    );
  });

  it("produces a document that still passes validation", () => {
    const result = applyNodeChange(
      buildDoc(),
      "a",
      { props: { text: "x" }, styles: { color: "red" } },
      "tablet",
    );
    expect(result.ok && parseComponentDocument(result.value).success).toBe(
      true,
    );
  });

  it.each([
    ["invalid props", { props: { text: 42 } }],
    ["unknown props", { props: { onClick: "x" } }],
    ["unsafe style", { styles: { color: "url(https://evil.example)" } }],
    ["unknown token", { styles: { color: "token(colors.nope)" } }],
    ["unknown property", { styles: { behavior: "none" } as never }],
    ["over-long name", { name: "x".repeat(81) }],
  ])("rejects %s without changing anything", (_label, change) => {
    const doc = buildDoc();
    const result = applyNodeChange(doc, "a", change, "desktop");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
  });

  it("rejects an unsafe link href", () => {
    const doc = parseComponentDocument({
      id: "d",
      schemaVersion: 1,
      name: "D",
      root: kids(createNode("section", { id: "root" }), [
        createNode("link", { id: "l" }),
      ]),
    });
    if (!doc.success) throw new Error("fixture invalid");
    const bad = applyNodeChange(
      doc.data,
      "l",
      { props: { href: "javascript:alert(1)" } },
      "desktop",
    );
    expect(bad.ok).toBe(false);
    const good = applyNodeChange(
      doc.data,
      "l",
      { props: { href: "https://example.com" } },
      "desktop",
    );
    expect(good.ok).toBe(true);
  });

  it("removes optional props set to undefined and clears style values with null", () => {
    const doc = parseComponentDocument({
      id: "d",
      schemaVersion: 1,
      name: "D",
      root: kids(createNode("section", { id: "root" }), [
        createNode("input", {
          id: "i",
          props: { label: "L", placeholder: "p" },
        }),
      ]),
    });
    if (!doc.success) throw new Error("fixture invalid");
    const result = applyNodeChange(
      doc.data,
      "i",
      { props: { placeholder: undefined }, styles: { gap: null } },
      "desktop",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const node = findNode(result.value.root, "i")!;
    expect("placeholder" in node.props).toBe(false);
    expect(node.styles.base.gap).toBeUndefined();
  });

  it("reports unknown nodes", () => {
    expect(applyNodeChange(buildDoc(), "ghost", {}, "desktop").ok).toBe(false);
  });
});

describe("resolveInsertPlacement", () => {
  it("appends to the root when nothing is selected", () => {
    expect(resolveInsertPlacement(buildRoot(), null)).toEqual({
      parentId: "root",
      index: 3,
    });
  });

  it("goes inside a selected container", () => {
    expect(resolveInsertPlacement(buildRoot(), "row")).toEqual({
      parentId: "row",
      index: 3,
    });
  });

  it("goes after a selected leaf", () => {
    expect(resolveInsertPlacement(buildRoot(), "b")).toEqual({
      parentId: "row",
      index: 2,
    });
  });

  it("falls back to the root for an unknown selection", () => {
    expect(resolveInsertPlacement(buildRoot(), "ghost")).toEqual({
      parentId: "root",
      index: 3,
    });
  });
});

describe("resolveDrop", () => {
  const root = buildRoot();

  it("places a new node before, after and inside targets", () => {
    const payload = { kind: "new", type: "badge" } as const;
    expect(resolveDrop(root, "b", "before", payload)).toEqual({
      parentId: "row",
      index: 1,
    });
    expect(resolveDrop(root, "b", "after", payload)).toEqual({
      parentId: "row",
      index: 2,
    });
    expect(resolveDrop(root, "card", "inside", payload)).toEqual({
      parentId: "card",
      index: 0,
    });
  });

  it("rejects dropping into leaves or beside the root", () => {
    const payload = { kind: "new", type: "badge" } as const;
    expect(resolveDrop(root, "a", "inside", payload)).toBeNull();
    expect(resolveDrop(root, "root", "before", payload)).toBeNull();
    expect(resolveDrop(root, "ghost", "inside", payload)).toBeNull();
  });

  it("rejects unregistered node types", () => {
    expect(
      resolveDrop(root, "row", "inside", {
        kind: "new",
        type: "iframe" as never,
      }),
    ).toBeNull();
  });

  it("rejects moving a node into itself or a descendant, or moving the root", () => {
    expect(
      resolveDrop(root, "row", "inside", { kind: "move", id: "row" }),
    ).toBeNull();
    expect(
      resolveDrop(root, "a", "before", { kind: "move", id: "row" }),
    ).toBeNull();
    expect(
      resolveDrop(root, "card", "inside", { kind: "move", id: "root" }),
    ).toBeNull();
  });

  it("adjusts indexes so a move behaves as expected within one parent", () => {
    // Drag "a" after "c": final order b, c, a.
    const drop = resolveDrop(root, "c", "after", { kind: "move", id: "a" })!;
    expect(drop).toEqual({ parentId: "row", index: 2 });
    const moved = moveNode(root, "a", drop.parentId, drop.index);
    expect(findNode(moved, "row")!.children.map((n) => n.id)).toEqual([
      "b",
      "c",
      "a",
    ]);

    // Drag "c" before "a": final order c, a, b.
    const up = resolveDrop(root, "a", "before", { kind: "move", id: "c" })!;
    const movedUp = moveNode(root, "c", up.parentId, up.index);
    expect(findNode(movedUp, "row")!.children.map((n) => n.id)).toEqual([
      "c",
      "a",
      "b",
    ]);
  });

  it("returns null for no-op moves", () => {
    // "b" is already right after "a" and right before "c".
    expect(
      resolveDrop(root, "a", "after", { kind: "move", id: "b" }),
    ).toBeNull();
    expect(
      resolveDrop(root, "c", "before", { kind: "move", id: "b" }),
    ).toBeNull();
    expect(
      resolveDrop(root, "b", "before", { kind: "move", id: "b" }),
    ).toBeNull();
    // Whereas "a" after "b" is a real reorder.
    expect(resolveDrop(root, "b", "after", { kind: "move", id: "a" })).toEqual({
      parentId: "row",
      index: 1,
    });
  });

  it("moves between parents", () => {
    const drop = resolveDrop(root, "card", "inside", {
      kind: "move",
      id: "a",
    })!;
    expect(drop).toEqual({ parentId: "card", index: 0 });
  });
});

describe("resolveSiblingMove", () => {
  const root = buildRoot();

  it("moves one step and stops at the edges", () => {
    expect(resolveSiblingMove(root, "b", -1)).toEqual({
      parentId: "row",
      index: 0,
    });
    expect(resolveSiblingMove(root, "b", 1)).toEqual({
      parentId: "row",
      index: 2,
    });
    expect(resolveSiblingMove(root, "a", -1)).toBeNull();
    expect(resolveSiblingMove(root, "c", 1)).toBeNull();
    expect(resolveSiblingMove(root, "root", 1)).toBeNull();
  });

  it("matches moveNode semantics", () => {
    const place = resolveSiblingMove(root, "a", 1)!;
    const moved = moveNode(root, "a", place.parentId, place.index);
    expect(findNode(moved, "row")!.children.map((n) => n.id)).toEqual([
      "b",
      "a",
      "c",
    ]);
  });
});

describe("setBreakpointWidth", () => {
  const doc = buildDoc();

  it("updates one width and leaves the rest", () => {
    const result = setBreakpointWidth(doc, "tablet", 820);
    expect(result.ok && result.value.breakpoints).toEqual({
      ...doc.breakpoints,
      tablet: 820,
    });
  });

  it("returns the same document for an unchanged width", () => {
    const result = setBreakpointWidth(doc, "tablet", doc.breakpoints.tablet);
    expect(result.ok && result.value).toBe(doc);
  });

  it("rejects non-integers and out-of-range widths", () => {
    expect(setBreakpointWidth(doc, "tablet", 800.5).ok).toBe(false);
    expect(setBreakpointWidth(doc, "mobile", 100).ok).toBe(false);
    expect(setBreakpointWidth(doc, "desktop", 5000).ok).toBe(false);
    expect(setBreakpointWidth(doc, "tablet", Number.NaN).ok).toBe(false);
  });

  it("keeps desktop > tablet > mobile", () => {
    expect(setBreakpointWidth(doc, "tablet", doc.breakpoints.desktop).ok).toBe(
      false,
    );
    expect(setBreakpointWidth(doc, "mobile", doc.breakpoints.tablet).ok).toBe(
      false,
    );
    expect(setBreakpointWidth(doc, "desktop", doc.breakpoints.tablet).ok).toBe(
      false,
    );
  });

  it("produces a document that still validates", () => {
    const result = setBreakpointWidth(doc, "mobile", 360);
    expect(result.ok && parseComponentDocument(result.value).success).toBe(
      true,
    );
  });
});

describe("clearBreakpointOverrides", () => {
  const withOverrides = (): ComponentDocument => {
    const doc = buildDoc();
    const edited = applyNodeChange(
      doc,
      doc.root.id,
      { styles: { gap: 4, padding: 2 } },
      "mobile",
    );
    if (!edited.ok) throw new Error(edited.error);
    return edited.value;
  };

  it("removes all overrides at that breakpoint only", () => {
    let doc = withOverrides();
    const tablet = applyNodeChange(
      doc,
      doc.root.id,
      { styles: { gap: 9 } },
      "tablet",
    );
    if (!tablet.ok) throw new Error(tablet.error);
    doc = tablet.value;

    const result = clearBreakpointOverrides(doc, doc.root.id, "mobile");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.root.styles.responsive).toEqual({
      tablet: { gap: 9 },
    });
  });

  it("drops the responsive key once nothing is left", () => {
    const doc = withOverrides();
    const result = clearBreakpointOverrides(doc, doc.root.id, "mobile");
    expect(result.ok && result.value.root.styles.responsive).toBeUndefined();
  });

  it("is a no-op without overrides, and refuses desktop or unknown ids", () => {
    const doc = buildDoc();
    const same = clearBreakpointOverrides(doc, doc.root.id, "tablet");
    expect(same.ok && same.value).toBe(doc);
    expect(clearBreakpointOverrides(doc, doc.root.id, "desktop").ok).toBe(
      false,
    );
    expect(clearBreakpointOverrides(doc, "missing", "mobile").ok).toBe(false);
  });
});
