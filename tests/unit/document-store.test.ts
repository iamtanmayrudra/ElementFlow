import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ComponentDocument } from "@/core/schema/component.schema";
import { heroSectionDocument } from "@/features/component-library/templates/sample-documents";
import {
  createDocumentStore,
  createFileBackend,
  createMemoryBackend,
  DocumentStoreError,
  MAX_DOCUMENTS_PER_USER,
  MAX_VERSIONS_PER_COMPONENT,
} from "@/services/documents/document-store";

function doc(id: string, name = "Thing"): ComponentDocument {
  return { ...heroSectionDocument, id, name };
}

const at = (iso: string) => new Date(iso);

describe("document store (memory)", () => {
  it("keeps each owner's components private", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await store.putDocument("alice", doc("card"), { create: true });
    expect(await store.getDocument("bob", "card")).toBeNull();
    expect(await store.listDocuments("bob")).toEqual([]);
    expect((await store.listDocuments("alice")).map((r) => r.document.id)).toEqual(["card"]);
  });

  it("lets two owners use the same component id without collision", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await store.putDocument("alice", doc("hero", "Alice hero"), { create: false });
    await store.putDocument("bob", doc("hero", "Bob hero"), { create: false });
    expect((await store.getDocument("alice", "hero"))?.document.name).toBe("Alice hero");
    expect((await store.getDocument("bob", "hero"))?.document.name).toBe("Bob hero");
  });

  it("refuses to create over an existing id, but allows a save", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await store.putDocument("alice", doc("card"), { create: true });
    await expect(store.putDocument("alice", doc("card"), { create: true })).rejects.toMatchObject({
      code: "exists",
    });
    await expect(store.putDocument("alice", doc("card", "Renamed"), { create: false })).resolves.toBeTruthy();
    expect((await store.getDocument("alice", "card"))?.document.name).toBe("Renamed");
  });

  it("enforces the per-user component limit", async () => {
    const store = createDocumentStore(createMemoryBackend());
    for (let i = 0; i < MAX_DOCUMENTS_PER_USER; i++) {
      await store.putDocument("alice", doc(`c-${i}`), { create: true });
    }
    await expect(store.putDocument("alice", doc("one-more"), { create: true })).rejects.toMatchObject({
      code: "quota",
    });
    // Other users are not affected by alice's limit.
    await expect(store.putDocument("bob", doc("first"), { create: true })).resolves.toBeTruthy();
  });

  it("keeps history newest first and skips an identical snapshot", async () => {
    const store = createDocumentStore(createMemoryBackend());
    const first = await store.addVersion("alice", "card", doc("card"), "one", at("2026-01-01T00:00:00Z"));
    const again = await store.addVersion("alice", "card", doc("card"), "dup", at("2026-01-02T00:00:00Z"));
    expect(again.id).toBe(first.id);

    const second = await store.addVersion("alice", "card", doc("card", "Changed"), "two", at("2026-01-03T00:00:00Z"));
    const list = await store.listVersions("alice", "card");
    expect(list.map((v) => v.id)).toEqual([second.id, first.id]);
  });

  it("caps history per component and trims labels", async () => {
    const store = createDocumentStore(createMemoryBackend());
    for (let i = 0; i < MAX_VERSIONS_PER_COMPONENT + 5; i++) {
      await store.addVersion(
        "alice",
        "card",
        doc("card", `v${i}`),
        `  label ${i}  `,
        at(`2026-01-${String(i + 1).padStart(2, "0")}T00:00:00Z`),
      );
    }
    const list = await store.listVersions("alice", "card");
    expect(list).toHaveLength(MAX_VERSIONS_PER_COMPONENT);
    expect(list[0].label).toBe(`label ${MAX_VERSIONS_PER_COMPONENT + 4}`);
  });

  it("removes only the owner's version", async () => {
    const store = createDocumentStore(createMemoryBackend());
    const mine = await store.addVersion("alice", "card", doc("card"), "mine");
    expect(await store.removeVersion("bob", "card", mine.id)).toBe(false);
    expect(await store.removeVersion("alice", "card", mine.id)).toBe(true);
    expect(await store.listVersions("alice", "card")).toEqual([]);
  });

  it("imports what the owner does not have and never overwrites", async () => {
    const store = createDocumentStore(createMemoryBackend());
    await store.putDocument("alice", doc("existing", "Server copy"), { create: true });
    const result = await store.importItems("alice", [
      { document: doc("existing", "Browser copy"), versions: [] },
      {
        document: doc("fresh"),
        versions: [
          { savedAt: "2026-01-01T00:00:00.000Z", label: "old", document: doc("fresh", "old") },
          { savedAt: "2026-02-01T00:00:00.000Z", label: "new", document: doc("fresh", "new") },
        ],
      },
    ]);
    expect(result).toEqual({ imported: 1, skipped: 1, overLimit: 0 });
    expect((await store.getDocument("alice", "existing"))?.document.name).toBe("Server copy");
    const history = await store.listVersions("alice", "fresh");
    expect(history.map((v) => v.label)).toEqual(["new", "old"]);
  });
});

describe("document store (file)", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "compoforge-workspace-"));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("keeps data across store instances", async () => {
    const file = path.join(dir, "workspace.json");
    await createDocumentStore(createFileBackend(file)).putDocument("alice", doc("card"), { create: true });
    const reopened = createDocumentStore(createFileBackend(file));
    expect((await reopened.getDocument("alice", "card"))?.document.id).toBe("card");
  });

  it("refuses to serve a corrupt file instead of guessing", async () => {
    const file = path.join(dir, "workspace.json");
    writeFileSync(file, "{ not json");
    await expect(createDocumentStore(createFileBackend(file)).listDocuments("alice")).rejects.toThrow(
      /corrupt/,
    );
  });

  it("refuses a stored document that no longer validates", async () => {
    const file = path.join(dir, "workspace.json");
    writeFileSync(
      file,
      JSON.stringify({
        version: 1,
        documents: [{ ownerId: "alice", updatedAt: "2026-01-01T00:00:00.000Z", document: { id: "x" } }],
        versions: [],
      }),
    );
    await expect(createDocumentStore(createFileBackend(file)).listDocuments("alice")).rejects.toThrow(
      /corrupt/,
    );
  });

  it("reports a missing error type as a store error", () => {
    expect(new DocumentStoreError("not_found", "gone").code).toBe("not_found");
  });
});
