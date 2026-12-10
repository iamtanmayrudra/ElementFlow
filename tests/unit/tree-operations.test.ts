import { describe, expect, it } from "vitest";
import { createNode } from "@/core/editor/node-factory";
import {
  TreeOperationError,
  collectIds,
  countNodes,
  duplicateNode,
  findNode,
  findParent,
  getNodePath,
  insertNode,
  moveNode,
  removeNode,
  setNodeName,
  setNodeProps,
  setNodeStyles,
} from "@/core/editor/tree-operations";
import type { ComponentNode } from "@/core/schema/node.schema";

function build(): ComponentNode {
  const withKids = (node: ComponentNode, children: ComponentNode[]) => ({
    ...node,
    children,
  });
  return withKids(createNode("section", { id: "root" }), [
    withKids(createNode("flex", { id: "row" }), [
      createNode("paragraph", { id: "a" }),
      createNode("paragraph", { id: "b" }),
    ]),
    withKids(createNode("card", { id: "card" }), [
      createNode("button", { id: "btn" }),
    ]),
    createNode("divider", { id: "hr" }),
  ]);
}

const ids = (node: ComponentNode) => node.children.map((c) => c.id);

function errorCode(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    if (error instanceof TreeOperationError) return error.code;
    throw error;
  }
  return undefined;
}

describe("queries", () => {
  it("finds nodes, parents and paths", () => {
    const root = build();
    expect(findNode(root, "btn")?.type).toBe("button");
    expect(findNode(root, "nope")).toBeNull();
    expect(findParent(root, "b")).toMatchObject({
      index: 1,
      parent: { id: "row" },
    });
    expect(getNodePath(root, "btn")).toEqual(["root", "card", "btn"]);
    expect(countNodes(root)).toBe(7);
  });
});

describe("insertNode", () => {
  it("inserts at an index and appends by default", () => {
    const root = build();
    const first = insertNode(root, "row", createNode("badge", { id: "x" }), 0);
    expect(ids(findNode(first, "row")!)).toEqual(["x", "a", "b"]);
    const last = insertNode(root, "row", createNode("badge", { id: "y" }));
    expect(ids(findNode(last, "row")!)).toEqual(["a", "b", "y"]);
  });

  it("does not mutate the input and shares untouched subtrees", () => {
    const root = build();
    const next = insertNode(root, "row", createNode("badge", { id: "x" }));
    expect(ids(findNode(root, "row")!)).toEqual(["a", "b"]);
    expect(next).not.toBe(root);
    expect(findNode(next, "card")).toBe(findNode(root, "card"));
  });

  it("rejects leaf parents, duplicate ids and bad indexes", () => {
    const root = build();
    expect(
      errorCode(() => insertNode(root, "a", createNode("badge", { id: "x" }))),
    ).toBe("NOT_A_CONTAINER");
    expect(
      errorCode(() =>
        insertNode(root, "row", createNode("badge", { id: "a" })),
      ),
    ).toBe("DUPLICATE_ID");
    expect(
      errorCode(() =>
        insertNode(root, "row", createNode("badge", { id: "x" }), 9),
      ),
    ).toBe("INVALID_INDEX");
    expect(
      errorCode(() =>
        insertNode(root, "ghost", createNode("badge", { id: "x" })),
      ),
    ).toBe("NOT_FOUND");
  });
});

describe("removeNode", () => {
  it("removes a subtree", () => {
    const next = removeNode(build(), "card");
    expect(ids(next)).toEqual(["row", "hr"]);
    expect(findNode(next, "btn")).toBeNull();
  });

  it("refuses to remove the root or a missing node", () => {
    expect(errorCode(() => removeNode(build(), "root"))).toBe(
      "CANNOT_MODIFY_ROOT",
    );
    expect(errorCode(() => removeNode(build(), "ghost"))).toBe("NOT_FOUND");
  });
});

describe("moveNode", () => {
  it("reorders within the same parent", () => {
    const next = moveNode(build(), "a", "row", 1);
    expect(ids(findNode(next, "row")!)).toEqual(["b", "a"]);
  });

  it("moves between parents", () => {
    const next = moveNode(build(), "btn", "row", 0);
    expect(ids(findNode(next, "row")!)).toEqual(["btn", "a", "b"]);
    expect(ids(findNode(next, "card")!)).toEqual([]);
  });

  it("rejects moves into itself or its descendants", () => {
    expect(errorCode(() => moveNode(build(), "row", "row"))).toBe(
      "INVALID_MOVE",
    );
    expect(errorCode(() => moveNode(build(), "card", "btn"))).toBe(
      "INVALID_MOVE",
    );
    expect(errorCode(() => moveNode(build(), "root", "row"))).toBe(
      "CANNOT_MODIFY_ROOT",
    );
  });

  it("leaves the tree unchanged when a move fails", () => {
    const root = build();
    expect(errorCode(() => moveNode(root, "a", "hr"))).toBe("NOT_A_CONTAINER");
    expect(ids(findNode(root, "row")!)).toEqual(["a", "b"]);
  });
});

describe("duplicateNode", () => {
  it("clones the subtree with fresh unique ids right after the original", () => {
    const root = build();
    const { root: next, newId } = duplicateNode(root, "row");

    expect(ids(next)).toEqual(["row", newId, "card", "hr"]);
    const copy = findNode(next, newId)!;
    expect(copy.children).toHaveLength(2);
    expect(copy.children.every((c) => !["a", "b"].includes(c.id))).toBe(true);

    const all = [...collectIds(next)];
    expect(all).toHaveLength(countNodes(next));
    expect(countNodes(next)).toBe(countNodes(root) + 3);
  });

  it("retries on id collisions and rejects the root", () => {
    const sequence = ["a", "fresh1", "fresh2"];
    const { root: next } = duplicateNode(
      build(),
      "row",
      () => sequence.shift() ?? "z",
    );
    expect(new Set(collectIds(next)).size).toBe(countNodes(next));
    expect(errorCode(() => duplicateNode(build(), "root"))).toBe(
      "CANNOT_MODIFY_ROOT",
    );
  });
});

describe("property and style updates", () => {
  it("merges props", () => {
    const root = build();
    const next = setNodeProps(root, "a", { text: "Hello" });
    expect(findNode(next, "a")!.props.text).toBe("Hello");
    expect(findNode(root, "a")!.props.text).not.toBe("Hello");
    // Untouched sibling keeps its identity (structural sharing).
    expect(findNode(next, "b")).toBe(findNode(root, "b"));
  });

  it("sets and clears the node name", () => {
    const named = setNodeName(build(), "a", "Intro");
    expect(findNode(named, "a")!.name).toBe("Intro");
    expect(
      findNode(setNodeName(named, "a", undefined), "a")!.name,
    ).toBeUndefined();
  });

  it("writes base and breakpoint style layers, pruning empty ones", () => {
    let root = setNodeStyles(build(), "a", "desktop", { color: "red" });
    expect(findNode(root, "a")!.styles.base.color).toBe("red");

    root = setNodeStyles(root, "a", "mobile", { fontSize: "12px" });
    expect(findNode(root, "a")!.styles.responsive).toEqual({
      mobile: { fontSize: "12px" },
    });
    expect(findNode(root, "a")!.styles.base.fontSize).not.toBe("12px");

    root = setNodeStyles(root, "a", "mobile", { fontSize: null });
    expect(findNode(root, "a")!.styles.responsive).toBeUndefined();

    root = setNodeStyles(root, "a", "desktop", { color: null });
    expect(findNode(root, "a")!.styles.base.color).toBeUndefined();
  });
});
