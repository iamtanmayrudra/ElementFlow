import { beforeEach, describe, expect, it } from "vitest";
import { findNode } from "@/core/editor/tree-operations";
import { parseComponentDocument } from "@/core/schema/component.schema";
import {
  createEditorStore,
  selectIsDirty,
  selectSelectedNode,
  type EditorStoreApi,
} from "@/features/visual-editor/store/editor.store";
import { heroSectionDocument } from "@/features/component-library/templates/sample-documents";

let store: EditorStoreApi;

const state = () => store.getState();
const root = () => state().history.present.root;
const childIds = (id: string) =>
  findNode(root(), id)!.children.map((c) => c.id);

beforeEach(() => {
  // These tests cover editing, not plan limits: run them as a Pro account.
  store = createEditorStore(heroSectionDocument, undefined, { plan: "pro" });
});

describe("editor store: document edits", () => {
  it("starts clean with nothing selected", () => {
    expect(selectIsDirty(state())).toBe(false);
    expect(state().selectedNodeId).toBeNull();
    expect(state().history.past).toHaveLength(0);
  });

  it("inserts into the selected container and selects the new node", () => {
    state().selectNode("hero-actions");
    const result = state().insertNode("button");
    expect(result.ok).toBe(true);
    const id = result.ok ? result.nodeId! : "";
    expect(childIds("hero-actions").at(-1)).toBe(id);
    expect(state().selectedNodeId).toBe(id);
    expect(selectIsDirty(state())).toBe(true);
  });

  it("inserts after a selected leaf", () => {
    state().selectNode("hero-title");
    const result = state().insertNode("paragraph");
    const id = result.ok ? result.nodeId! : "";
    const ids = childIds("hero-root");
    expect(ids[ids.indexOf("hero-title") + 1]).toBe(id);
  });

  it("produces documents that still validate", () => {
    state().insertNode("card");
    state().updateNode("hero-title", { props: { text: "Edited" } });
    expect(parseComponentDocument(state().history.present).success).toBe(true);
  });

  it("rejects an invalid update and leaves the document untouched", () => {
    const before = state().history.present;
    const result = state().updateNode("hero-title", { props: { level: 99 } });
    expect(result.ok).toBe(false);
    expect(state().history.present).toBe(before);
  });

  it("removes a node and selects its parent", () => {
    state().selectNode("hero-arrow");
    expect(state().removeNode("hero-arrow").ok).toBe(true);
    expect(findNode(root(), "hero-arrow")).toBeNull();
    expect(state().selectedNodeId).toBe("hero-secondary");
  });

  it("refuses to remove the root", () => {
    const result = state().removeNode("hero-root");
    expect(result.ok).toBe(false);
    expect(findNode(root(), "hero-root")).not.toBeNull();
  });

  it("duplicates a node and selects the copy", () => {
    const result = state().duplicateNode("feature-fast");
    const id = result.ok ? result.nodeId! : "";
    expect(state().selectedNodeId).toBe(id);
    expect(childIds("hero-features")).toHaveLength(4);
    expect(childIds("hero-features")[1]).toBe(id);
  });

  it("moves nodes with an explicit placement and by sibling steps", () => {
    state().moveNode("feature-safe", { parentId: "hero-features", index: 0 });
    expect(childIds("hero-features")[0]).toBe("feature-safe");

    state().moveNodeBy("feature-safe", 1);
    expect(childIds("hero-features")[1]).toBe("feature-safe");
    expect(state().moveNodeBy("feature-fast", -1).ok).toBe(false);
  });

  it("stamps updatedAt on every change", () => {
    state().updateNode("hero-title", { name: "Title" });
    expect(state().history.present.updatedAt).toBeDefined();
  });
});

describe("editor store: styles and breakpoints", () => {
  it("writes styles to the active breakpoint only", () => {
    state().setBreakpoint("mobile");
    state().updateNode("hero-copy", { styles: { fontSize: "14px" } });
    const node = findNode(root(), "hero-copy")!;
    expect(node.styles.responsive?.mobile?.fontSize).toBe("14px");
    expect(node.styles.base.fontSize).toBe("18px");
  });

  it("keeps responsive overrides through a save-shaped round trip", () => {
    state().setBreakpoint("tablet");
    state().updateNode("hero-copy", { styles: { fontSize: "15px" } });
    const roundTripped = JSON.parse(JSON.stringify(state().history.present));
    const parsed = parseComponentDocument(roundTripped);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(
        findNode(parsed.data.root, "hero-copy")!.styles.responsive?.tablet
          ?.fontSize,
      ).toBe("15px");
    }
  });
});

describe("editor store: undo and redo", () => {
  it("undoes and redoes structural changes", () => {
    state().removeNode("hero-badge");
    expect(findNode(root(), "hero-badge")).toBeNull();

    state().undo();
    expect(findNode(root(), "hero-badge")).not.toBeNull();
    expect(selectIsDirty(state())).toBe(false); // back to the saved snapshot

    state().redo();
    expect(findNode(root(), "hero-badge")).toBeNull();
  });

  it("merges typing in one field into a single undo step", () => {
    for (const text of ["N", "Ne", "New", "New!"]) {
      state().updateNode("hero-badge", { props: { text } });
    }
    expect(state().history.past).toHaveLength(1);
    state().undo();
    expect(findNode(root(), "hero-badge")!.props.text).toBe("New release");
  });

  it("does not merge edits to different fields or after reselecting", () => {
    state().updateNode("hero-badge", { props: { text: "A" } });
    state().updateNode("hero-copy", { props: { text: "B" } });
    expect(state().history.past).toHaveLength(2);

    state().updateNode("hero-badge", { props: { text: "C" } });
    state().selectNode("hero-badge");
    state().updateNode("hero-badge", { props: { text: "D" } });
    expect(state().history.past).toHaveLength(4);
  });

  it("clears the selection when undo removes the selected node", () => {
    state().insertNode("badge");
    const id = state().selectedNodeId!;
    expect(selectSelectedNode(state())?.id).toBe(id);
    state().undo();
    expect(state().selectedNodeId).toBeNull();
  });

  it("reset commits the original document as an undoable step", () => {
    state().removeNode("hero-badge");
    state().resetToInitial();
    expect(findNode(root(), "hero-badge")).not.toBeNull();
    state().undo();
    expect(findNode(root(), "hero-badge")).toBeNull();
  });
});

describe("editor store: persistence state", () => {
  it("markSaved clears the dirty flag until the next edit", () => {
    state().insertNode("badge");
    expect(selectIsDirty(state())).toBe(true);
    state().markSaved(state().history.present);
    expect(selectIsDirty(state())).toBe(false);
    state().undo();
    expect(selectIsDirty(state())).toBe(true);
  });

  it("hydrate replaces the document and resets history", () => {
    state().insertNode("badge");
    const stored = { ...heroSectionDocument, name: "Stored copy" };
    state().hydrate(stored);
    expect(state().history.present).toBe(stored);
    expect(state().history.past).toHaveLength(0);
    expect(state().hydrated).toBe(true);
    expect(selectIsDirty(state())).toBe(false);
  });

  it("hydrate without stored data only flips the flag", () => {
    state().hydrate(null);
    expect(state().hydrated).toBe(true);
    expect(state().history.present).toBe(heroSectionDocument);
  });
});

describe("editor store: responsive editing", () => {
  it("changes a breakpoint width as one undoable, coalesced step", () => {
    state().setBreakpointWidth("tablet", 800);
    state().setBreakpointWidth("tablet", 810);
    expect(state().history.present.breakpoints.tablet).toBe(810);
    expect(state().history.past).toHaveLength(1);
    state().undo();
    expect(state().history.present.breakpoints.tablet).toBe(
      heroSectionDocument.breakpoints.tablet,
    );
  });

  it("reports an invalid width without changing the document", () => {
    const before = state().history.present;
    const result = state().setBreakpointWidth("tablet", 10);
    expect(result.ok).toBe(false);
    expect(state().history.present).toBe(before);
  });

  it("stores edits made on a breakpoint as overrides, and clears them", () => {
    state().setBreakpoint("mobile");
    state().updateNode("hero-title", { styles: { fontSize: "20px" } });
    expect(
      findNode(root(), "hero-title")!.styles.responsive?.mobile?.fontSize,
    ).toBe("20px");

    state().clearOverrides("hero-title");
    expect(
      findNode(root(), "hero-title")!.styles.responsive?.mobile,
    ).toBeUndefined();

    state().undo();
    expect(
      findNode(root(), "hero-title")!.styles.responsive?.mobile?.fontSize,
    ).toBe("20px");
  });

  it("the document keeps its responsive configuration through a save and reopen", () => {
    state().setBreakpoint("tablet");
    state().updateNode("hero-title", { styles: { fontSize: "30px" } });
    state().setBreakpointWidth("mobile", 360);

    const reopened = parseComponentDocument(
      JSON.parse(JSON.stringify(state().history.present)),
    );
    expect(reopened.success).toBe(true);
    if (!reopened.success) return;
    expect(reopened.data.breakpoints.mobile).toBe(360);
    expect(
      findNode(reopened.data.root, "hero-title")!.styles.responsive?.tablet,
    ).toEqual({ fontSize: "30px" });
  });
});
