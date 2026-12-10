import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  AuthError,
  loginUser,
  registerUser,
  safeNextPath,
} from "@/services/auth/auth-service";
import { readCookie, userFromRequest } from "@/services/auth/accounts";
import { hashPassword, verifyPassword } from "@/services/auth/password";
import {
  createSessionToken,
  resolveSessionSecret,
  verifySessionToken,
} from "@/services/auth/session";
import {
  createFileUserRepository,
  createMemoryUserRepository,
  DuplicateEmailError,
  type StoredUser,
} from "@/services/auth/user-store";

const SECRET = "x".repeat(40);

describe("password hashing", () => {
  it("verifies the right password and rejects the wrong one", async () => {
    const hash = await hashPassword("correct horse");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct horse", hash)).toBe(true);
    expect(await verifyPassword("correct horse!", hash)).toBe(false);
  });

  it("salts each hash, so equal passwords get different hashes", async () => {
    expect(await hashPassword("same-password")).not.toBe(
      await hashPassword("same-password"),
    );
  });

  it("returns false for malformed stored values instead of throwing", async () => {
    expect(await verifyPassword("x", "")).toBe(false);
    expect(await verifyPassword("x", "scrypt$abc$8$1$a$b")).toBe(false);
    expect(await verifyPassword("x", "bcrypt$1$2$3$4$5")).toBe(false);
  });
});

describe("session tokens", () => {
  it("round-trips a user id while valid", () => {
    const token = createSessionToken("user-1", SECRET, 1_000_000);
    expect(verifySessionToken(token, SECRET, 1_000_000)?.sub).toBe("user-1");
  });

  it("rejects a token signed with another secret", () => {
    const token = createSessionToken("user-1", SECRET, 1_000_000);
    expect(verifySessionToken(token, "y".repeat(40), 1_000_000)).toBeNull();
  });

  it("rejects a tampered payload", () => {
    const token = createSessionToken("user-1", SECRET, 1_000_000);
    const [, signature] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "admin", exp: 9_999_999_999 })).toString("base64url");
    expect(verifySessionToken(`${forged}.${signature}`, SECRET, 1_000_000)).toBeNull();
  });

  it("rejects an expired token", () => {
    const token = createSessionToken("user-1", SECRET, 1_000_000, 60);
    expect(verifySessionToken(token, SECRET, 1_000_000 + 61_000)).toBeNull();
  });

  it("rejects missing or malformed tokens", () => {
    expect(verifySessionToken(undefined, SECRET)).toBeNull();
    expect(verifySessionToken("nodot", SECRET)).toBeNull();
    expect(verifySessionToken("a.", SECRET)).toBeNull();
  });

  it("refuses a short configured secret", () => {
    expect(() => resolveSessionSecret({ env: { COMPOFORGE_SESSION_SECRET: "short" } })).toThrow();
  });

  it("requires a configured secret in production", () => {
    expect(() => resolveSessionSecret({ env: {}, production: true })).toThrow();
  });
});

describe("accounts", () => {
  it("registers, normalises the email, and signs in", async () => {
    const repo = createMemoryUserRepository();
    const user = await registerUser(repo, {
      name: "  Ada  ",
      email: "  Ada@Example.COM ",
      password: "long-enough",
    });
    expect(user.email).toBe("ada@example.com");
    expect(user.name).toBe("Ada");
    expect(await loginUser(repo, { email: "ADA@example.com", password: "long-enough" })).toEqual(user);
  });

  it("refuses a second account with the same email", async () => {
    const repo = createMemoryUserRepository();
    await registerUser(repo, { name: "A", email: "a@example.com", password: "long-enough" });
    await expect(
      registerUser(repo, { name: "B", email: "a@example.com", password: "long-enough" }),
    ).rejects.toMatchObject({ code: "email_taken" });
  });

  it("gives the same error for an unknown email and a wrong password", async () => {
    const repo = createMemoryUserRepository();
    await registerUser(repo, { name: "A", email: "a@example.com", password: "long-enough" });
    const wrongPassword = await loginUser(repo, { email: "a@example.com", password: "nope-nope" }).catch((e) => e);
    const unknownEmail = await loginUser(repo, { email: "b@example.com", password: "nope-nope" }).catch((e) => e);
    expect(wrongPassword).toBeInstanceOf(AuthError);
    expect(unknownEmail).toBeInstanceOf(AuthError);
    expect(wrongPassword.message).toBe(unknownEmail.message);
  });

  it("validates input before touching storage", async () => {
    const repo = createMemoryUserRepository();
    await expect(registerUser(repo, { name: "", email: "x", password: "short" })).rejects.toMatchObject({
      code: "invalid_input",
    });
  });
});

describe("file user store", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "compoforge-users-"));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  const sample = (id: string, email: string): StoredUser => ({
    id,
    name: "Sample",
    email,
    passwordHash: "scrypt$16384$8$1$AAAA$BBBB",
    createdAt: "2026-01-01T00:00:00.000Z",
  });

  it("persists accounts across repository instances", async () => {
    const file = path.join(dir, "users.json");
    await createFileUserRepository(file).create(sample("1", "one@example.com"));
    expect((await createFileUserRepository(file).findById("1"))?.email).toBe("one@example.com");
  });

  it("rejects duplicate emails even when written concurrently", async () => {
    const repo = createFileUserRepository(path.join(dir, "users.json"));
    const results = await Promise.allSettled([
      repo.create(sample("1", "same@example.com")),
      repo.create(sample("2", "same@example.com")),
    ]);
    const rejected = results.filter((r) => r.status === "rejected");
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(DuplicateEmailError);
  });
});

describe("request helpers", () => {
  it("reads one cookie from a header", () => {
    expect(readCookie("a=1; compoforge_session=tok.en; b=2", "compoforge_session")).toBe("tok.en");
    expect(readCookie(null, "compoforge_session")).toBeUndefined();
  });

  it("returns no user without a session cookie", async () => {
    expect(await userFromRequest(new Request("http://localhost/api/ai/status"))).toBeNull();
  });
});

describe("safeNextPath", () => {
  it("keeps same-site relative paths", () => {
    expect(safeNextPath("/editor/hero-section?tab=1")).toBe("/editor/hero-section?tab=1");
  });

  it("falls back for anything that could leave the site", () => {
    for (const value of ["https://evil.example", "//evil.example", "/\\evil.example", "dashboard", "", null, undefined]) {
      expect(safeNextPath(value)).toBe("/dashboard");
    }
  });
});
