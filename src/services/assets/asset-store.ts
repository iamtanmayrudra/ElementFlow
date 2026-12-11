import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  ALLOWED_IMAGE_TYPES,
  cleanFileName,
  detectImageType,
  MAX_ASSET_BYTES,
  MAX_ASSETS_PER_USER,
  type ImageMimeType,
} from "./image-type";

/*
 * Per-user image uploads. Every operation takes the owner id, so one account
 * can never list, read or delete another account's images. Metadata lives in
 * one JSON index; the bytes are one file each.
 */

export const ASSET_ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

export type AssetErrorCode = "invalid" | "too_large" | "quota" | "not_found";

export class AssetError extends Error {
  constructor(
    readonly code: AssetErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AssetError";
  }
}

export interface AssetRecord {
  id: string;
  ownerId: string;
  name: string;
  mimeType: ImageMimeType;
  size: number;
  createdAt: string;
}

/** The public shape of an asset: what the API returns, never the owner. */
export function assetView(record: AssetRecord) {
  return {
    id: record.id,
    name: record.name,
    mimeType: record.mimeType,
    size: record.size,
    createdAt: record.createdAt,
    url: `/api/assets/${record.id}`,
  };
}

export interface AssetWithBytes {
  record: AssetRecord;
  bytes: Uint8Array;
}

export interface AssetStore {
  list(ownerId: string): Promise<AssetRecord[]>;
  get(ownerId: string, id: string): Promise<AssetWithBytes | null>;
  /** Checks the bytes are a supported image within the size limit, then stores them. */
  put(ownerId: string, input: { name: string; bytes: Uint8Array }, now?: Date): Promise<AssetRecord>;
  remove(ownerId: string, id: string): Promise<boolean>;
}

/** Where the store keeps its data. Swapped for a fake in tests. */
export interface AssetIO {
  readIndex(): AssetRecord[];
  writeIndex(records: AssetRecord[]): void;
  readBlob(id: string): Uint8Array | null;
  writeBlob(id: string, bytes: Uint8Array): void;
  removeBlob(id: string): void;
}

export interface AssetStoreOptions {
  maxPerUser?: number;
  maxBytes?: number;
}

export function createAssetStore(io: AssetIO, options: AssetStoreOptions = {}): AssetStore {
  const maxPerUser = options.maxPerUser ?? MAX_ASSETS_PER_USER;
  const maxBytes = options.maxBytes ?? MAX_ASSET_BYTES;

  // One operation at a time, so two uploads cannot interleave their index writes.
  let queue: Promise<unknown> = Promise.resolve();
  function run<T>(task: () => T): Promise<T> {
    const job = queue.then(task);
    queue = job.catch(() => undefined);
    return job;
  }

  return {
    list: (ownerId) =>
      run(() =>
        io
          .readIndex()
          .filter((asset) => asset.ownerId === ownerId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      ),

    get: (ownerId, id) =>
      run(() => {
        if (!ASSET_ID_PATTERN.test(id)) return null;
        const record = io.readIndex().find((a) => a.ownerId === ownerId && a.id === id);
        if (!record) return null;
        const bytes = io.readBlob(id);
        return bytes ? { record, bytes } : null;
      }),

    put: (ownerId, input, now = new Date()) =>
      run(() => {
        if (input.bytes.byteLength > maxBytes) {
          throw new AssetError("too_large", "Images can be up to 5 MB.");
        }
        const mimeType = detectImageType(input.bytes);
        if (!mimeType) {
          throw new AssetError(
            "invalid",
            `Upload a ${ALLOWED_IMAGE_TYPES.map((t) => t.replace("image/", "").toUpperCase()).join(", ")} image.`,
          );
        }
        const index = io.readIndex();
        if (index.filter((a) => a.ownerId === ownerId).length >= maxPerUser) {
          throw new AssetError("quota", `You can keep up to ${maxPerUser} images.`);
        }
        const record: AssetRecord = {
          id: randomUUID(),
          ownerId,
          name: cleanFileName(input.name),
          mimeType,
          size: input.bytes.byteLength,
          createdAt: now.toISOString(),
        };
        io.writeBlob(record.id, input.bytes);
        io.writeIndex([...index, record]);
        return record;
      }),

    remove: (ownerId, id) =>
      run(() => {
        if (!ASSET_ID_PATTERN.test(id)) return false;
        const index = io.readIndex();
        if (!index.some((a) => a.ownerId === ownerId && a.id === id)) return false;
        io.writeIndex(index.filter((a) => !(a.ownerId === ownerId && a.id === id)));
        io.removeBlob(id);
        return true;
      }),
  };
}

const recordSchema = z.object({
  id: z.string().regex(ASSET_ID_PATTERN),
  ownerId: z.string().min(1),
  name: z.string().min(1).max(120),
  mimeType: z.enum(ALLOWED_IMAGE_TYPES),
  size: z.number().int().positive().max(MAX_ASSET_BYTES),
  createdAt: z.string(),
});

const indexSchema = z.object({ version: z.literal(1), assets: z.array(recordSchema) });

/** Files on disk: `indexFile` for metadata, `blobDir` for the image bytes. */
export function createFileAssetIO(indexFile: string, blobDir: string): AssetIO {
  const blobPath = (id: string) => path.join(blobDir, id);
  return {
    readIndex() {
      if (!existsSync(indexFile)) return [];
      let json: unknown;
      try {
        json = JSON.parse(readFileSync(indexFile, "utf8"));
      } catch {
        throw new Error(`Asset index is corrupt: ${indexFile}`);
      }
      const parsed = indexSchema.safeParse(json);
      if (!parsed.success) throw new Error(`Asset index is corrupt: ${indexFile}`);
      return parsed.data.assets;
    },

    writeIndex(records) {
      mkdirSync(path.dirname(indexFile), { recursive: true });
      const temp = `${indexFile}.${process.pid}.tmp`;
      writeFileSync(temp, JSON.stringify({ version: 1, assets: records }, null, 2), {
        mode: 0o600,
      });
      renameSync(temp, indexFile);
    },

    readBlob(id) {
      const file = blobPath(id);
      return existsSync(file) ? new Uint8Array(readFileSync(file)) : null;
    },

    writeBlob(id, bytes) {
      mkdirSync(blobDir, { recursive: true });
      writeFileSync(blobPath(id), bytes, { mode: 0o600 });
    },

    removeBlob(id) {
      rmSync(blobPath(id), { force: true });
    },
  };
}

export const DEFAULT_ASSET_INDEX = path.join(process.cwd(), ".data", "assets.json");
export const DEFAULT_ASSET_DIR = path.join(process.cwd(), ".data", "assets");

let instance: AssetStore | null = null;

/** One store per server process. */
export function getAssetStore(): AssetStore {
  instance ??= createAssetStore(createFileAssetIO(DEFAULT_ASSET_INDEX, DEFAULT_ASSET_DIR));
  return instance;
}
