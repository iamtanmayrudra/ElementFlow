import { z } from "zod";
import { isSafeStyleValue } from "./style-properties";

export const TOKEN_GROUPS = [
  "colors",
  "spacing",
  "fontSizes",
  "radii",
  "shadows",
] as const;
export type TokenGroup = (typeof TOKEN_GROUPS)[number];

const tokenName = z.string().regex(/^[a-z][a-zA-Z0-9-]{0,39}$/, {
  message: "Token names start with a lowercase letter (letters, digits, -).",
});

const tokenValue = z
  .string()
  .refine((v) => isSafeStyleValue(v), "Unsafe or invalid token value.");

const tokenGroup = z.record(tokenName, tokenValue);

export const designTokensSchema = z.object({
  colors: tokenGroup.default({}),
  spacing: tokenGroup.default({}),
  fontSizes: tokenGroup.default({}),
  radii: tokenGroup.default({}),
  shadows: tokenGroup.default({}),
});

export type DesignTokens = z.output<typeof designTokensSchema>;

/**
 * Style values reference tokens as `token(group.name)`, for example
 * `token(colors.primary)`. The pattern is global so a value may combine
 * several references (e.g. `token(spacing.sm) token(spacing.md)`).
 */
export const TOKEN_REFERENCE = /token\(\s*([a-zA-Z]+)\.([a-zA-Z0-9-]+)\s*\)/g;

export function isTokenGroup(value: string): value is TokenGroup {
  return (TOKEN_GROUPS as readonly string[]).includes(value);
}

/** The first `token(group.name)` reference in `value` that `tokens` lacks, or null. */
export function findUnknownTokenReference(
  value: string,
  tokens: DesignTokens,
): string | null {
  for (const [, group, name] of value.matchAll(TOKEN_REFERENCE)) {
    if (!isTokenGroup(group) || !Object.hasOwn(tokens[group], name)) {
      return `${group}.${name}`;
    }
  }
  return null;
}
