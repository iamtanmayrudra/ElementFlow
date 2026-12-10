import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

/*
 * Account storage behind a small interface. The file-backed store is for
 * local development and single-server demos. A real deployment swaps in a
 * database implementation of UserRepository without touching the routes.
 */

export type Plan = "free" | "pro";

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  /** Missing on accounts created before plans existed: treated as free. */
  plan?: Plan;
}

/** What the rest of the app may see: never the password hash. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  plan: Plan;
}

export interface UserRepository {
  findByEmail(email: string): Promise<StoredUser | null>;
  findById(id: string): Promise<StoredUser | null>;
  /** Throws DuplicateEmailError when the email is already registered. */
  create(user: StoredUser): Promise<void>;
  /** Changes the editable fields of an existing account. Null if it is gone. */
  update(id: string, patch: UserPatch): Promise<StoredUser | null>;
}

export type UserPatch = Partial<Pick<StoredUser, "name" | "passwordHash" | "plan">>;

export class DuplicateEmailError extends Error {
  constructor() {
    super("An account with this email already exists.");
    this.name = "DuplicateEmailError";
  }
}

export function toPublicUser(user: StoredUser): PublicUser {
  return { id: user.id, name: user.name, email: user.email, plan: user.plan ?? "free" };
}

const storedUserSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().min(3),
  passwordHash: z.string().min(1),
  createdAt: z.string(),
  plan: z.enum(["free", "pro"]).optional(),
});

const fileSchema = z.object({
  version: z.literal(1),
  users: z.array(storedUserSchema),
});

export function createMemoryUserRepository(): UserRepository {
  const users = new Map<string, StoredUser>();
  return {
    async findByEmail(email) {
      return [...users.values()].find((u) => u.email === email) ?? null;
    },
    async findById(id) {
      return users.get(id) ?? null;
    },
    async create(user) {
      if ([...users.values()].some((u) => u.email === user.email)) {
        throw new DuplicateEmailError();
      }
      users.set(user.id, user);
    },
    async update(id, patch) {
      const current = users.get(id);
      if (!current) return null;
      const next = { ...current, ...patch };
      users.set(id, next);
      return next;
    },
  };
}

export const DEFAULT_USER_FILE = path.join(process.cwd(), ".data", "users.json");

/**
 * JSON-file repository. Writes go to a temporary file and are renamed into
 * place, so a crash mid-write cannot leave a half-written account list.
 * Writes are serialised inside the process; it is not safe across several
 * server instances, which is why a database replaces it in production.
 */
export function createFileUserRepository(
  filePath: string = DEFAULT_USER_FILE,
): UserRepository {
  let queue: Promise<unknown> = Promise.resolve();

  function read(): StoredUser[] {
    if (!existsSync(filePath)) return [];
    const parsed = fileSchema.safeParse(
      JSON.parse(readFileSync(filePath, "utf8")) as unknown,
    );
    if (!parsed.success) {
      throw new Error(`User file is corrupt: ${filePath}`);
    }
    return parsed.data.users;
  }

  function write(users: StoredUser[]): void {
    mkdirSync(path.dirname(filePath), { recursive: true });
    const temp = `${filePath}.${process.pid}.tmp`;
    writeFileSync(temp, JSON.stringify({ version: 1, users }, null, 2), {
      mode: 0o600,
    });
    renameSync(temp, filePath);
  }

  function serialise<T>(task: () => T): Promise<T> {
    const next = queue.then(task, task);
    queue = next.catch(() => undefined);
    return next;
  }

  return {
    findByEmail(email) {
      return serialise(() => read().find((u) => u.email === email) ?? null);
    },
    findById(id) {
      return serialise(() => read().find((u) => u.id === id) ?? null);
    },
    create(user) {
      return serialise(() => {
        const users = read();
        if (users.some((u) => u.email === user.email)) {
          throw new DuplicateEmailError();
        }
        write([...users, user]);
      });
    },
    update(id, patch) {
      return serialise(() => {
        const users = read();
        const index = users.findIndex((u) => u.id === id);
        if (index < 0) return null;
        const next = { ...users[index], ...patch };
        users[index] = next;
        write(users);
        return next;
      });
    },
  };
}
