import { describe, expect, it } from "vitest";
import type { ComponentDocument } from "@/core/schema/component.schema";
import { heroSectionDocument } from "@/features/component-library/templates/sample-documents";
import {
  deleteVersion,
  importComponents,
  loadComponent,
  saveComponent,
  saveVersion,
} from "@/services/documents/component-workspace";
import {
  createDocumentStore,
  createMemoryBackend,
  DocumentStoreError,
} from "@/services/documents/document-store";

const sample = heroSectionDocument;
const custom = (id: string): ComponentDocument => ({ ...heroSectionDocument, id, name: "Custom" });

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
  await expect(promise).rejects.toBeInstanceOf(DocumentStoreError);
}

describe("loadComponent", () => {
  it("serves the sample until the user saves a copy", async () => {
    const store = createDocumentStore(createMemoryBackend());
    const view = await loadComponent(store, "alice", sample.id, sample);
    expect(view?.hasSavedCopy).toBe(false);
    expect(view?.current.id).toBe(sample.id);

    await saveComponent(store, "alice", { ...sample, name: "Edited" }, sample.id);
    const edited = await loadComponent(store, "alice", sample.id, sample);
    expect(edited?.hasSavedCopy).toBe(true);
    expect(edited?.current.name).toBe("Edited");
    // Reset still returns to the sample, not to the saved copy.
    expect(edited?.original.name).toBe(sample.name);
  });

  it("returns null for an unknown id that another user owns", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await store.putDocument("bob", custom("private"), { create: true });
    expect(await loadComponent(store, "alice", "private", null)).toBeNull();
  });
});

describe("saveComponent", () => {
  it("rejects a document whose id does not match the URL", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await expectCode(saveComponent(store, "alice", custom("other"), "card"), "invalid");
  });

  it("rejects data that fails validation", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await expectCode(saveComponent(store, "alice", { id: "card" }, "card"), "invalid");
  });
});

describe("saveVersion and deleteVersion", () => {
  it("rejects an overlong label", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await expectCode(
      saveVersion(store, "alice", sample.id, { document: sample, label: "x".repeat(81) }),
      "invalid",
    );
  });

  it("reports a version that no longer exists", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await expectCode(deleteVersion(store, "alice", sample.id, "00000000-0000-0000-0000-000000000000"), "not_found");
  });

  it("rejects a malformed version id before touching storage", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await expectCode(deleteVersion(store, "alice", sample.id, "../../etc"), "invalid");
  });
});

describe("importComponents", () => {
  it("drops invalid items, counts them, and imports the rest", async () => {
    const store = createDocumentStore(createMemoryBackend());
    const summary = await importComponents(store, "alice", {
      documents: [
        { document: custom("good"), versions: [] },
        { document: { nonsense: true }, versions: [] },
        {
          document: custom("with-history"),
          versions: [
            { savedAt: "2026-01-01T00:00:00.000Z", label: "ok", document: custom("with-history") },
            { savedAt: "2026-01-02T00:00:00.000Z", label: "wrong id", document: custom("elsewhere") },
          ],
        },
      ],
    });
    expect(summary).toEqual({ imported: 2, skipped: 0, overLimit: 0, invalid: 1 });
    const history = await store.listVersions("alice", "with-history");
    expect(history.map((v) => v.label)).toEqual(["ok"]);
  });

  it("rejects a payload that is not shaped like an import", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await expectCode(importComponents(store, "alice", { documents: "nope" }), "invalid");
  });
});
