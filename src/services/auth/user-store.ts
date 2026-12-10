import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { sql } from "@vercel/postgres";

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

/** Durable repository for Vercel Postgres. Set POSTGRES_URL in the Vercel project. */
export function createPostgresUserRepository(): UserRepository {
  let ready: Promise<void> | null = null;

  function ensureTable(): Promise<void> {
    ready ??= sql`
      CREATE TABLE IF NOT EXISTS compoforge_users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL,
        plan TEXT NOT NULL DEFAULT 'free'
      )
    `.then(() => undefined);
    return ready;
  }

  function rowToUser(row: Record<string, unknown>): StoredUser {
    return {
      id: String(row.id),
      name: String(row.name),
      email: String(row.email),
      passwordHash: String(row.password_hash),
      createdAt: new Date(String(row.created_at)).toISOString(),
      plan: row.plan === "pro" ? "pro" : "free",
    };
  }

  return {
    async findByEmail(email) {
      await ensureTable();
      const result = await sql`SELECT * FROM compoforge_users WHERE email = ${email} LIMIT 1`;
      return result.rows[0] ? rowToUser(result.rows[0]) : null;
    },
    async findById(id) {
      await ensureTable();
      const result = await sql`SELECT * FROM compoforge_users WHERE id = ${id} LIMIT 1`;
      return result.rows[0] ? rowToUser(result.rows[0]) : null;
    },
    async create(user) {
      await ensureTable();
      try {
        await sql`
          INSERT INTO compoforge_users (id, name, email, password_hash, created_at, plan)
          VALUES (${user.id}, ${user.name}, ${user.email}, ${user.passwordHash}, ${user.createdAt}, ${user.plan ?? "free"})
        `;
      } catch (error) {
        if (error instanceof Error && /unique/i.test(error.message)) {
          throw new DuplicateEmailError();
        }
        throw error;
      }
    },
    async update(id, patch) {
      await ensureTable();
      const current = await this.findById(id);
      if (!current) return null;
      const next = { ...current, ...patch };
      await sql`
        UPDATE compoforge_users
        SET name = ${next.name}, password_hash = ${next.passwordHash}, plan = ${next.plan ?? "free"}
        WHERE id = ${id}
      `;
      return next;
    },
  };
}
