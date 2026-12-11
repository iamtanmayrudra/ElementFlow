import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  parseComponentDocument,
  type ComponentDocument,
} from "@/core/schema/component.schema";

/*
 * Per-user storage for component documents and their version history.
 * Every operation takes the owner id, so one account can never read or change
 * another account's data. The file backend is for local development and a
 * single server; a database implementation of DocumentStore replaces it later.
 */

export const MAX_DOCUMENTS_PER_USER = 200;
export const MAX_VERSIONS_PER_COMPONENT = 20;
export const MAX_LABEL_LENGTH = 80;

export type DocumentStoreErrorCode = "exists" | "quota" | "invalid" | "not_found" | "plan";

export class DocumentStoreError extends Error {
  constructor(
    readonly code: DocumentStoreErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "DocumentStoreError";
  }
}

export interface DocumentRecord {
  ownerId: string;
  updatedAt: string;
  document: ComponentDocument;
}

export interface VersionRecord {
  id: string;
  ownerId: string;
  componentId: string;
  savedAt: string;
  label: string;
  document: ComponentDocument;
}

export interface ImportItem {
  document: ComponentDocument;
  versions: { savedAt: string; label: string; document: ComponentDocument }[];
}

export interface ImportResult {
  imported: number;
  skipped: number;
  overLimit: number;
}

export interface DocumentStore {
  listDocuments(ownerId: string): Promise<DocumentRecord[]>;
  getDocument(ownerId: string, id: string): Promise<DocumentRecord | null>;
  /** Create (fails with "exists" when taken) or replace this owner's copy. */
  putDocument(
    ownerId: string,
    document: ComponentDocument,
    options: { create: boolean },
    now?: Date,
  ): Promise<DocumentRecord>;
  /** Removes this owner's copy and its version history. False when there was none. */
  deleteDocument(ownerId: string, id: string): Promise<boolean>;
  listVersions(ownerId: string, componentId: string): Promise<VersionRecord[]>;
  /** Newest first. Identical to the newest version: returns it unchanged. */
  addVersion(
    ownerId: string,
    componentId: string,
    document: ComponentDocument,
    label: string,
    now?: Date,
  ): Promise<VersionRecord>;
  removeVersion(
    ownerId: string,
    componentId: string,
    versionId: string,
  ): Promise<boolean>;
  /** Imports components this owner does not have yet; never overwrites. */
  importItems(ownerId: string, items: ImportItem[], now?: Date): Promise<ImportResult>;
}

interface WorkspaceState {
  documents: DocumentRecord[];
  versions: VersionRecord[];
}

export interface StateBackend {
  read(): WorkspaceState;
  write(state: WorkspaceState): void;
}

const EMPTY_STATE: WorkspaceState = { documents: [], versions: [] };

export function createMemoryBackend(): StateBackend {
  let state: WorkspaceState = EMPTY_STATE;
  return {
    read: () => state,
    write: (next) => {
      state = next;
    },
  };
}

const fileSchema = z.object({
  version: z.literal(1),
  documents: z.array(
    z.object({ ownerId: z.string().min(1), updatedAt: z.string(), document: z.unknown() }),
  ),
  versions: z.array(
    z.object({
      id: z.string().min(1).max(64),
      ownerId: z.string().min(1),
      componentId: z.string().min(1),
      savedAt: z.string(),
      label: z.string().max(MAX_LABEL_LENGTH),
      document: z.unknown(),
    }),
  ),
});

function corrupt(filePath: string): Error {
  return new Error(`Workspace data is corrupt: ${filePath}`);
}

/** Every stored document is re-validated on read; invalid data is never served. */
export function createFileBackend(filePath: string): StateBackend {
  return {
    read() {
      if (!existsSync(filePath)) return EMPTY_STATE;
      let json: unknown;
      try {
        json = JSON.parse(readFileSync(filePath, "utf8"));
      } catch {
        throw corrupt(filePath);
      }
      const file = fileSchema.safeParse(json);
      if (!file.success) throw corrupt(filePath);

      const documents: DocumentRecord[] = file.data.documents.map((entry) => {
        const parsed = parseComponentDocument(entry.document);
        if (!parsed.success) throw corrupt(filePath);
        return { ownerId: entry.ownerId, updatedAt: entry.updatedAt, document: parsed.data };
      });
      const versions: VersionRecord[] = file.data.versions.map((entry) => {
        const parsed = parseComponentDocument(entry.document);
        if (!parsed.success) throw corrupt(filePath);
        return { ...entry, document: parsed.data };
      });
      return { documents, versions };
    },

    write(state) {
      mkdirSync(path.dirname(filePath), { recursive: true });
      const temp = `${filePath}.${process.pid}.tmp`;
      writeFileSync(temp, JSON.stringify({ version: 1, ...state }, null, 2), {
        mode: 0o600,
      });
      renameSync(temp, filePath);
    },
  };
}

function sameDocument(a: ComponentDocument, b: ComponentDocument): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function ownedBy(state: WorkspaceState, ownerId: string, componentId: string) {
  return state.documents.filter(
    (d) => d.ownerId === ownerId && d.document.id === componentId,
  );
}

function countOwned(state: WorkspaceState, ownerId: string): number {
  return state.documents.filter((d) => d.ownerId === ownerId).length;
}

function versionsOf(
  state: WorkspaceState,
  ownerId: string,
  componentId: string,
): VersionRecord[] {
  return state.versions
    .filter((v) => v.ownerId === ownerId && v.componentId === componentId)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/**
 * Store logic over a backend. Operations run one at a time, so two requests
 * cannot interleave their read-modify-write steps inside this process.
 */
export function createDocumentStore(backend: StateBackend): DocumentStore {
  let queue: Promise<unknown> = Promise.resolve();

  function run<T>(
    task: (state: WorkspaceState) => { next?: WorkspaceState; result: T },
  ): Promise<T> {
    const job = queue.then(() => {
      const { next, result } = task(backend.read());
      if (next) backend.write(next);
      return result;
    });
    queue = job.catch(() => undefined);
    return job;
  }

  return {
    listDocuments: (ownerId) =>
      run((state) => ({
        result: state.documents
          .filter((d) => d.ownerId === ownerId)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      })),

    getDocument: (ownerId, id) =>
      run((state) => ({
        result: ownedBy(state, ownerId, id)[0] ?? null,
      })),

    putDocument: (ownerId, document, options, now = new Date()) =>
      run((state) => {
        const exists = ownedBy(state, ownerId, document.id).length > 0;
        if (exists && options.create) {
          throw new DocumentStoreError("exists", "You already have a component with this id.");
        }
        if (!exists && countOwned(state, ownerId) >= MAX_DOCUMENTS_PER_USER) {
          throw new DocumentStoreError(
            "quota",
            `You can keep up to ${MAX_DOCUMENTS_PER_USER} components.`,
          );
        }
        const record: DocumentRecord = { ownerId, updatedAt: now.toISOString(), document };
        const others = state.documents.filter(
          (d) => !(d.ownerId === ownerId && d.document.id === document.id),
        );
        return { next: { ...state, documents: [...others, record] }, result: record };
      }),

    deleteDocument: (ownerId, id) =>
      run((state) => {
        if (ownedBy(state, ownerId, id).length === 0) return { result: false };
        return {
          next: {
            documents: state.documents.filter(
              (d) => !(d.ownerId === ownerId && d.document.id === id),
            ),
            versions: state.versions.filter(
              (v) => !(v.ownerId === ownerId && v.componentId === id),
            ),
          },
          result: true,
        };
      }),

    listVersions: (ownerId, componentId) =>
      run((state) => ({ result: versionsOf(state, ownerId, componentId) })),

    addVersion: (ownerId, componentId, document, label, now = new Date()) =>
      run((state) => {
        const current = versionsOf(state, ownerId, componentId);
        const newest = current[0];
        if (newest && sameDocument(newest.document, document)) {
          return { result: newest };
        }
        const version: VersionRecord = {
          id: randomUUID(),
          ownerId,
          componentId,
          savedAt: now.toISOString(),
          label: label.trim().slice(0, MAX_LABEL_LENGTH),
          document,
        };
        const kept = [version, ...current].slice(0, MAX_VERSIONS_PER_COMPONENT);
        const others = state.versions.filter(
          (v) => !(v.ownerId === ownerId && v.componentId === componentId),
        );
        return { next: { ...state, versions: [...others, ...kept] }, result: version };
      }),

    removeVersion: (ownerId, componentId, versionId) =>
      run((state) => {
        const match = (v: VersionRecord) =>
          v.ownerId === ownerId && v.componentId === componentId && v.id === versionId;
        if (!state.versions.some(match)) return { result: false };
        return {
          next: { ...state, versions: state.versions.filter((v) => !match(v)) },
          result: true,
        };
      }),

    importItems: (ownerId, items, now = new Date()) =>
      run((state) => {
        const at = now.toISOString();
        const result: ImportResult = { imported: 0, skipped: 0, overLimit: 0 };
        let documents = state.documents;
        let versions = state.versions;
        let owned = countOwned(state, ownerId);

        for (const item of items) {
          const id = item.document.id;
          if (ownedBy({ ...state, documents }, ownerId, id).length > 0) {
            result.skipped += 1;
            continue;
          }
          if (owned >= MAX_DOCUMENTS_PER_USER) {
            result.overLimit += 1;
            continue;
          }
          documents = [...documents, { ownerId, updatedAt: at, document: item.document }];
          owned += 1;
          result.imported += 1;

          const newest = [...item.versions]
            .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
            .slice(0, MAX_VERSIONS_PER_COMPONENT);
          versions = [
            ...versions,
            ...newest.map((v) => ({
              id: randomUUID(),
              ownerId,
              componentId: id,
              savedAt: v.savedAt,
              label: v.label.trim().slice(0, MAX_LABEL_LENGTH),
              document: v.document,
            })),
          ];
        }
        return { next: { documents, versions }, result };
      }),
  };
}

export const DEFAULT_WORKSPACE_FILE = path.join(process.cwd(), ".data", "workspace.json");

let instance: DocumentStore | null = null;

/** One store per server process. */
export function getDocumentStore(): DocumentStore {
  instance ??= createDocumentStore(createFileBackend(DEFAULT_WORKSPACE_FILE));
  return instance;
}
