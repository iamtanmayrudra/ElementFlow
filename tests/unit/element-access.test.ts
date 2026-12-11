import { describe, expect, it } from "vitest";
import { createNode } from "@/core/editor/node-factory";
import type { ComponentDocument } from "@/core/schema/component.schema";
import type { ComponentNode } from "@/core/schema/node.schema";
import {
  FREE_ELEMENT_TYPES,
  isElementAllowed,
  PRO_ELEMENT_TYPES,
  proElementsAdded,
} from "@/core/schema/element-access";
import { NODE_TYPES } from "@/core/schema/node-types";
import {
  accordionDocument,
  heroSectionDocument,
} from "@/features/component-library/templates/sample-documents";
import { createEditorStore } from "@/features/visual-editor/store/editor.store";
import {
  createComponent,
  importComponents,
  saveComponent,
} from "@/services/documents/component-workspace";
import {
  createDocumentStore,
  createMemoryBackend,
  DocumentStoreError,
} from "@/services/documents/document-store";

const sample = heroSectionDocument;

/** A document whose only element is one basic heading: nothing a free account cannot add. */
function basicDoc(id: string): ComponentDocument {
  return { ...sample, id, root: { ...sample.root, children: [createNode("heading")] } };
}

/** The sample with one extra element appended to its root. */
function withChild(doc: ComponentDocument, child: ComponentNode): ComponentDocument {
  return { ...doc, root: { ...doc.root, children: [...doc.root.children, child] } };
}

async function expectPlanError(promise: Promise<unknown>) {
  await expect(promise).rejects.toBeInstanceOf(DocumentStoreError);
  await expect(promise).rejects.toMatchObject({ code: "plan" });
}

describe("element access", () => {
  it("gives free accounts ten basic elements and leaves the rest to Pro", () => {
    expect(FREE_ELEMENT_TYPES).toHaveLength(10);
    expect([...FREE_ELEMENT_TYPES, ...PRO_ELEMENT_TYPES].sort()).toEqual([...NODE_TYPES].sort());
    expect(isElementAllowed("free", "heading")).toBe(true);
    expect(isElementAllowed("free", "card")).toBe(false);
    expect(isElementAllowed("pro", "card")).toBe(true);
  });

  it("counts only Pro elements that the new tree adds over the baseline", () => {
    const card = createNode("card");
    const root = { ...sample.root, children: [] };
    expect(proElementsAdded(root, { ...root, children: [card] })).toEqual(["card"]);
    expect(proElementsAdded(null, { ...root, children: [createNode("heading")] })).toEqual([]);
    expect(proElementsAdded(root, { ...root, children: [card] })).not.toContain("heading");
  });
});

describe("saving with a plan", () => {
  it("refuses a free account that adds a Pro element to a new component", async () => {
    const store = createDocumentStore(createMemoryBackend());
    const next = withChild({ ...sample, id: "fresh" }, createNode("card"));
    await expectPlanError(
      createComponent(store, "alice", next, { plan: "free", sample: null }),
    );
    expect(await store.getDocument("alice", "fresh")).toBeNull();
  });

  it("lets a free account create a component from basic elements", async () => {
    const store = createDocumentStore(createMemoryBackend());
    const next = basicDoc("basic");
    await expect(
      createComponent(store, "alice", next, { plan: "free", sample: null }),
    ).resolves.toBeDefined();
  });

  it("lets a Pro account add Pro elements", async () => {
    const store = createDocumentStore(createMemoryBackend());
    const next = withChild({ ...sample, id: "pro-one" }, createNode("card"));
    await expect(
      createComponent(store, "alice", next, { plan: "pro", sample: null }),
    ).resolves.toBeDefined();
  });

  it("keeps Pro elements a free account already has, but blocks adding more", async () => {
    const store = createDocumentStore(createMemoryBackend());
    const withCard = withChild(sample, createNode("card"));
    // Baseline is the sample with one card; the card is kept, so the save is allowed.
    await saveComponent(store, "alice", withCard, sample.id, {
      plan: "pro",
      sample,
    });
    await expect(
      saveComponent(store, "alice", withCard, sample.id, { plan: "free", sample: withCard }),
    ).resolves.toBeDefined();

    const adding = withChild(withCard, createNode("card"));
    await expectPlanError(
      saveComponent(store, "alice", adding, sample.id, { plan: "free", sample: withCard }),
    );
  });

  it("skips imported components that need Pro for a free account", async () => {
    const store = createDocumentStore(createMemoryBackend());
    const basic = basicDoc("imp-basic");
    const pro = withChild({ ...sample, id: "imp-pro" }, createNode("card"));
    const summary = await importComponents(
      store,
      "alice",
      {
        documents: [
          { document: basic, versions: [] },
          { document: pro, versions: [] },
        ],
      },
      { plan: "free", sample: null },
    );
    expect(summary.imported).toBe(1);
    expect(summary.invalid).toBe(1);
    expect(await store.getDocument("alice", "imp-pro")).toBeNull();
  });
});

describe("editing with a plan", () => {
  it("refuses a free editor inserting a Pro element, and allows a basic one", () => {
    const store = createEditorStore(sample, undefined, { plan: "free" });
    const refused = store.getState().insertNode("card");
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error).toContain("Pro plan");

    expect(store.getState().insertNode("heading").ok).toBe(true);
  });

  it("lets a Pro editor insert any element", () => {
    const store = createEditorStore(sample, undefined, { plan: "pro" });
    expect(store.getState().insertNode("card").ok).toBe(true);
  });

  it("refuses a free editor duplicating a Pro element", () => {
    const withCard = withChild(sample, createNode("card"));
    const store = createEditorStore(withCard, undefined, { plan: "free" });
    const card = withCard.root.children.at(-1);
    expect(card).toBeDefined();
    const result = store.getState().duplicateNode(card!.id);
    expect(result.ok).toBe(false);
  });
});

describe("accordion sample", () => {
  it("uses only basic elements, so free accounts can edit it", () => {
    expect(proElementsAdded(null, accordionDocument.root)).toEqual([]);
  });
});
