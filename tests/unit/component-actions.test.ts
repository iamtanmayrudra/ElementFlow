import { describe, expect, it } from "vitest";
import type { ComponentDocument } from "@/core/schema/component.schema";
import { heroSectionDocument } from "@/features/component-library/templates/sample-documents";
import {
  deleteComponent,
  loadComponent,
  renameComponent,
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

describe("deleteComponent", () => {
  it("removes the saved copy and its version history", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await saveComponent(store, "alice", custom("mine"), "mine");
    await saveVersion(store, "alice", "mine", { document: custom("mine"), label: "first" });
    expect(await store.listVersions("alice", "mine")).toHaveLength(1);

    await deleteComponent(store, "alice", "mine");

    expect(await store.getDocument("alice", "mine")).toBeNull();
    expect(await store.listVersions("alice", "mine")).toHaveLength(0);
    await expectCode(deleteComponent(store, "alice", "mine"), "not_found");
  });

  it("resets an edited sample to the original", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await saveComponent(store, "alice", { ...sample, name: "Edited" }, sample.id);

    await deleteComponent(store, "alice", sample.id);

    const view = await loadComponent(store, "alice", sample.id, sample);
    expect(view?.hasSavedCopy).toBe(false);
    expect(view?.current.name).toBe(sample.name);
  });

  it("refuses a sample that has no saved copy", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await expectCode(deleteComponent(store, "alice", sample.id), "not_found");
  });

  it("never deletes another account's copy with the same id", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await saveComponent(store, "alice", custom("shared"), "shared");
    await saveComponent(store, "bob", custom("shared"), "shared");

    await deleteComponent(store, "alice", "shared");

    expect(await store.getDocument("alice", "shared")).toBeNull();
    expect(await store.getDocument("bob", "shared")).not.toBeNull();
  });

  it("rejects a malformed id before touching storage", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await expectCode(deleteComponent(store, "alice", "../etc"), "invalid");
  });
});

describe("renameComponent", () => {
  it("renames the saved copy and keeps its content", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await saveComponent(store, "alice", custom("mine"), "mine");

    const record = await renameComponent(store, "alice", "mine", "  Pricing card  ", null);

    expect(record.document.name).toBe("Pricing card");
    const stored = await store.getDocument("alice", "mine");
    expect(stored?.document.name).toBe("Pricing card");
    expect(stored?.document.root).toEqual(custom("mine").root);
  });

  it("renaming a sample creates the account's copy and leaves the sample unchanged", async () => {
    const store = createDocumentStore(createMemoryBackend());

    await renameComponent(store, "alice", sample.id, "Landing hero", sample);

    const view = await loadComponent(store, "alice", sample.id, sample);
    expect(view?.hasSavedCopy).toBe(true);
    expect(view?.current.name).toBe("Landing hero");
    expect(view?.original.name).toBe(sample.name);
  });

  it("rejects an empty or overlong name", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await saveComponent(store, "alice", custom("mine"), "mine");
    await expectCode(renameComponent(store, "alice", "mine", "   ", null), "invalid");
    await expectCode(renameComponent(store, "alice", "mine", "x".repeat(101), null), "invalid");
    expect((await store.getDocument("alice", "mine"))?.document.name).toBe("Custom");
  });

  it("reports a missing component as not found", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await expectCode(renameComponent(store, "alice", "nope", "Name", null), "not_found");
  });

  it("does not rename another account's copy", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await saveComponent(store, "bob", custom("mine"), "mine");
    await expectCode(renameComponent(store, "alice", "mine", "Stolen", null), "not_found");
    expect((await store.getDocument("bob", "mine"))?.document.name).toBe("Custom");
  });
});
