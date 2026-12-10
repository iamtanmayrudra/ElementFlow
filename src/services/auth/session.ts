import {
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

/*
 * Signed session tokens: base64url(payload) + "." + base64url(HMAC-SHA256).
 * The payload is only the user id and an expiry, so a stolen cookie is useless
 * after it expires and a forged one fails the signature check.
 */

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
const MIN_SECRET_LENGTH = 32;

const payloadSchema = z.strictObject({
  sub: z.string().min(1).max(64),
  exp: z.number().int().positive(),
});

export type SessionPayload = z.infer<typeof payloadSchema>;

export interface SecretSource {
  env?: Record<string, string | undefined>;
  production?: boolean;
  /** Where a development secret is kept so every module instance shares it. */
  devSecretFile?: string;
}

/**
 * The signing secret. Production must set COMPOFORGE_SESSION_SECRET (at least
 * 32 characters) and never falls back. Development generates one and keeps it
 * in the data folder, so sessions survive restarts and all server bundles agree.
 */
export function resolveSessionSecret(source: SecretSource = {}): string {
  const env = source.env ?? process.env;
  const production = source.production ?? env.NODE_ENV === "production";
  const configured = env.COMPOFORGE_SESSION_SECRET?.trim();

  if (configured) {
    if (configured.length < MIN_SECRET_LENGTH) {
      throw new Error(
        `COMPOFORGE_SESSION_SECRET must be at least ${MIN_SECRET_LENGTH} characters.`,
      );
    }
    return configured;
  }
  if (production) {
    throw new Error("COMPOFORGE_SESSION_SECRET is required in production.");
  }

  const file = source.devSecretFile ?? path.join(process.cwd(), ".data", "dev-session-secret");
  if (existsSync(file)) return readFileSync(file, "utf8").trim();
  const secret = randomBytes(48).toString("base64url");
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, secret, { mode: 0o600 });
  return secret;
}

function sign(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

export function createSessionToken(
  userId: string,
  secret: string,
  now: number = Date.now(),
  maxAgeSeconds: number = SESSION_MAX_AGE_SECONDS,
): string {
  const payload: SessionPayload = {
    sub: userId,
    exp: Math.floor(now / 1000) + maxAgeSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded, secret)}`;
}

/** Null for anything forged, malformed, or expired. Never throws. */
export function verifySessionToken(
  token: string | undefined,
  secret: string,
  now: number = Date.now(),
): SessionPayload | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0 || dot === token.length - 1) return null;

  const encoded = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expected = Buffer.from(sign(encoded, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }

  let json: unknown;
  try {
    json = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const parsed = payloadSchema.safeParse(json);
  if (!parsed.success) return null;
  if (parsed.data.exp * 1000 <= now) return null;
  return parsed.data;
}
