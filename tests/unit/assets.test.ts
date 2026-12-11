import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  AssetError,
  createAssetStore,
  createFileAssetIO,
  type AssetIO,
  type AssetRecord,
} from "@/services/assets/asset-store";
import { cleanFileName, detectImageType } from "@/services/assets/image-type";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const GIF = new Uint8Array([...Buffer.from("GIF89a"), 1, 0, 1, 0]);
const WEBP = new Uint8Array([...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP")]);
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

function memoryIO(): AssetIO {
  let index: AssetRecord[] = [];
  const blobs = new Map<string, Uint8Array>();
  return {
    readIndex: () => index,
    writeIndex: (records) => {
      index = records;
    },
    readBlob: (id) => blobs.get(id) ?? null,
    writeBlob: (id, bytes) => {
      blobs.set(id, bytes);
    },
    removeBlob: (id) => {
      blobs.delete(id);
    },
  };
}

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toBeInstanceOf(AssetError);
  await expect(promise).rejects.toMatchObject({ code });
}

describe("detectImageType", () => {
  it("recognises the supported image formats by their leading bytes", () => {
    expect(detectImageType(PNG)).toBe("image/png");
    expect(detectImageType(JPEG)).toBe("image/jpeg");
    expect(detectImageType(GIF)).toBe("image/gif");
    expect(detectImageType(WEBP)).toBe("image/webp");
  });

  it("refuses SVG, HTML, text and empty files, whatever they are named", () => {
    expect(detectImageType(SVG)).toBeNull();
    expect(detectImageType(new TextEncoder().encode("<html>hi</html>"))).toBeNull();
    expect(detectImageType(new Uint8Array())).toBeNull();
  });
});

describe("cleanFileName", () => {
  it("keeps only the file's own name", () => {
    expect(cleanFileName("C:\\Users\\me\\hero shot.png")).toBe("hero shot.png");
    expect(cleanFileName("../../etc/logo.png")).toBe("logo.png");
  });

  it("drops control characters and falls back when nothing is left", () => {
    expect(cleanFileName("a\u0000b\u001fc.png")).toBe("abc.png");
    expect(cleanFileName("   ")).toBe("image");
    expect(cleanFileName("x".repeat(300)).length).toBe(120);
  });
});

describe("asset store", () => {
  it("stores an upload with the type taken from its bytes, not its name", async () => {
    const store = createAssetStore(memoryIO());
    const record = await store.put("alice", { name: "photo.svg", bytes: PNG });
    expect(record.mimeType).toBe("image/png");
    expect(record.name).toBe("photo.svg");
    expect(record.size).toBe(PNG.byteLength);
  });

  it("returns the bytes only to the account that uploaded them", async () => {
    const store = createAssetStore(memoryIO());
    const { id } = await store.put("alice", { name: "a.png", bytes: PNG });

    expect((await store.get("alice", id))?.bytes).toEqual(PNG);
    expect(await store.get("bob", id)).toBeNull();
  });

  it("lists only the account's own images, newest first", async () => {
    const store = createAssetStore(memoryIO());
    await store.put("alice", { name: "old.png", bytes: PNG }, new Date("2026-01-01T00:00:00Z"));
    await store.put("alice", { name: "new.jpg", bytes: JPEG }, new Date("2026-02-01T00:00:00Z"));
    await store.put("bob", { name: "bobs.gif", bytes: GIF });

    const names = (await store.list("alice")).map((a) => a.name);
    expect(names).toEqual(["new.jpg", "old.png"]);
  });

  it("removes only the account's own image", async () => {
    const store = createAssetStore(memoryIO());
    const { id } = await store.put("alice", { name: "a.png", bytes: PNG });

    expect(await store.remove("bob", id)).toBe(false);
    expect(await store.get("alice", id)).not.toBeNull();

    expect(await store.remove("alice", id)).toBe(true);
    expect(await store.get("alice", id)).toBeNull();
    expect(await store.remove("alice", id)).toBe(false);
  });

  it("refuses files that are not images", async () => {
    const store = createAssetStore(memoryIO());
    await expectCode(store.put("alice", { name: "x.svg", bytes: SVG }), "invalid");
    expect(await store.list("alice")).toHaveLength(0);
  });

  it("refuses files over the size limit", async () => {
    const store = createAssetStore(memoryIO(), { maxBytes: 8 });
    await expectCode(store.put("alice", { name: "big.png", bytes: PNG }), "too_large");
  });

  it("stops an account at its image quota", async () => {
    const store = createAssetStore(memoryIO(), { maxPerUser: 2 });
    await store.put("alice", { name: "1.png", bytes: PNG });
    await store.put("alice", { name: "2.png", bytes: PNG });
    await expectCode(store.put("alice", { name: "3.png", bytes: PNG }), "quota");
    // The quota is per account.
    await expect(store.put("bob", { name: "1.png", bytes: PNG })).resolves.toBeDefined();
  });

  it("ignores ids that do not look like ours", async () => {
    const store = createAssetStore(memoryIO());
    expect(await store.get("alice", "../../secrets")).toBeNull();
    expect(await store.remove("alice", "../../secrets")).toBe(false);
  });
});

describe("file-backed asset store", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it("keeps uploads on disk across store instances", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "assets-"));
    dirs.push(dir);
    const index = path.join(dir, "assets.json");
    const blobs = path.join(dir, "blobs");

    const first = createAssetStore(createFileAssetIO(index, blobs));
    const record = await first.put("alice", { name: "logo.png", bytes: PNG });

    const second = createAssetStore(createFileAssetIO(index, blobs));
    expect((await second.get("alice", record.id))?.bytes).toEqual(PNG);
    expect(await second.remove("alice", record.id)).toBe(true);
    expect(await createAssetStore(createFileAssetIO(index, blobs)).list("alice")).toHaveLength(0);
  });
});
