import { randomUUID } from "node:crypto";
import { z } from "zod";
import { hashPassword, verifyPassword } from "./password";
import {
  DuplicateEmailError,
  toPublicUser,
  type PublicUser,
  type UserRepository,
} from "./user-store";

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

export type AuthErrorCode =
  | "invalid_input"
  | "email_taken"
  | "invalid_credentials"
  | "not_found";

export class AuthError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

const registerSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email("Enter a valid email address.")),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
    .max(MAX_PASSWORD_LENGTH),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form and try again.";
}

export function parseRegisterInput(value: unknown): RegisterInput {
  const parsed = registerSchema.safeParse(value);
  if (!parsed.success) throw new AuthError("invalid_input", firstIssue(parsed.error));
  return parsed.data;
}

export function parseLoginInput(value: unknown): LoginInput {
  const parsed = loginSchema.safeParse(value);
  if (!parsed.success) {
    throw new AuthError("invalid_input", "Enter your email and password.");
  }
  return parsed.data;
}

export async function registerUser(
  repository: UserRepository,
  value: unknown,
  now: Date = new Date(),
): Promise<PublicUser> {
  const input = parseRegisterInput(value);
  const passwordHash = await hashPassword(input.password);
  try {
    const user = {
      id: randomUUID(),
      name: input.name,
      email: input.email,
      passwordHash,
      createdAt: now.toISOString(),
    };
    await repository.create(user);
    return toPublicUser(user);
  } catch (error) {
    if (error instanceof DuplicateEmailError) {
      throw new AuthError("email_taken", "An account with this email already exists.");
    }
    throw error;
  }
}

let decoyHash: Promise<string> | null = null;

/** A real hash checked against unknown emails, so timing reveals nothing. */
function getDecoyHash(): Promise<string> {
  decoyHash ??= hashPassword("decoy-password-for-timing");
  return decoyHash;
}

export async function loginUser(
  repository: UserRepository,
  value: unknown,
): Promise<PublicUser> {
  const input = parseLoginInput(value);
  const user = await repository.findByEmail(input.email);
  const hash = user ? user.passwordHash : await getDecoyHash();
  const matches = await verifyPassword(input.password, hash);
  if (!user || !matches) {
    throw new AuthError("invalid_credentials", "Email or password is incorrect.");
  }
  return toPublicUser(user);
}

const profileSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
});

const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password.").max(MAX_PASSWORD_LENGTH),
    newPassword: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
      .max(MAX_PASSWORD_LENGTH),
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: "Choose a password different from your current one.",
    path: ["newPassword"],
  });

export type ProfileInput = z.infer<typeof profileSchema>;
export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>;

export function parseProfileInput(value: unknown): ProfileInput {
  const parsed = profileSchema.safeParse(value);
  if (!parsed.success) throw new AuthError("invalid_input", firstIssue(parsed.error));
  return parsed.data;
}

export function parsePasswordChangeInput(value: unknown): PasswordChangeInput {
  const parsed = passwordChangeSchema.safeParse(value);
  if (!parsed.success) throw new AuthError("invalid_input", firstIssue(parsed.error));
  return parsed.data;
}

/** Changes the display name of the signed-in account. */
export async function updateProfile(
  repository: UserRepository,
  userId: string,
  value: unknown,
): Promise<PublicUser> {
  const input = parseProfileInput(value);
  const updated = await repository.update(userId, { name: input.name });
  if (!updated) throw new AuthError("not_found", "Account not found.");
  return toPublicUser(updated);
}

/**
 * Replaces the password after checking the current one. The new hash is only
 * written once the current password matches.
 */
export async function changePassword(
  repository: UserRepository,
  userId: string,
  value: unknown,
): Promise<void> {
  const input = parsePasswordChangeInput(value);
  const user = await repository.findById(userId);
  if (!user) throw new AuthError("not_found", "Account not found.");
  const matches = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!matches) {
    throw new AuthError("invalid_credentials", "Your current password is incorrect.");
  }
  const passwordHash = await hashPassword(input.newPassword);
  const updated = await repository.update(userId, { passwordHash });
  if (!updated) throw new AuthError("not_found", "Account not found.");
}

/** Only same-site relative paths, so a login link cannot bounce to another site. */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || value.length > 2048) return "/dashboard";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/dashboard";
  }
  return value;
}
