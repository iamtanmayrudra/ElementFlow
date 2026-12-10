import { describe, expect, it } from "vitest";
import { resolveAfterPlacement } from "@/core/editor/commands";
import { findNode } from "@/core/editor/tree-operations";
import { heroSectionDocument } from "@/features/component-library/templates/sample-documents";
import { createEditorStore } from "@/features/visual-editor/store/editor.store";

const root = heroSectionDocument.root;

describe("resolveAfterPlacement", () => {
  it("places the new element right after a child of the root", () => {
    const first = root.children[0];
    expect(resolveAfterPlacement(root, first.id)).toEqual({
      parentId: root.id,
      index: 1,
    });
  });

  it("places it inside the same parent for a nested element", () => {
    const parent = root.children.find((child) => child.children.length > 1);
    expect(parent).toBeDefined();
    const inner = parent!.children[0];
    expect(resolveAfterPlacement(root, inner.id)).toEqual({
      parentId: parent!.id,
      index: 1,
    });
  });

  it("has no answer for the root or an unknown id", () => {
    expect(resolveAfterPlacement(root, root.id)).toBeNull();
    expect(resolveAfterPlacement(root, "does-not-exist")).toBeNull();
  });
});

describe("editor store: insertNodeAfter", () => {
  it("inserts a new element after the anchor and selects it", () => {
    const store = createEditorStore(heroSectionDocument);
    const anchor = store.getState().history.present.root.children[0];
    const before = store.getState().history.present.root.children.length;

    const result = store.getState().insertNodeAfter(anchor.id, "divider");
    expect(result.ok).toBe(true);
    const nodeId = result.ok ? result.nodeId : undefined;

    const { history, selectedNodeId } = store.getState();
    const children = history.present.root.children;
    expect(children).toHaveLength(before + 1);
    expect(children[1].id).toBe(nodeId);
    expect(children[1].type).toBe("divider");
    expect(selectedNodeId).toBe(nodeId);
    expect(findNode(history.present.root, nodeId!)).not.toBeNull();
  });

  it("refuses to add a sibling to the root", () => {
    const store = createEditorStore(heroSectionDocument);
    const result = store.getState().insertNodeAfter(root.id, "divider");
    expect(result.ok).toBe(false);
    expect(store.getState().history.present.root.children).toHaveLength(
      root.children.length,
    );
  });
});
