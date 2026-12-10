import type { CSSProperties } from "react";
import { mergeResponsiveStyles } from "../responsive/responsive-styles";
import type { Breakpoint } from "../schema/breakpoint";
import type { ComponentNode } from "../schema/node.schema";
import type { StyleValue } from "../schema/style-properties";
import {
  TOKEN_REFERENCE,
  isTokenGroup,
  type DesignTokens,
} from "../schema/tokens.schema";

/** Replace `token(group.name)` references with the token's value. */
export function resolveTokenReferences(
  value: StyleValue,
  tokens: DesignTokens,
): StyleValue {
  if (typeof value !== "string") return value;
  return value.replace(
    TOKEN_REFERENCE,
    (match, group: string, name: string) => {
      if (!isTokenGroup(group)) return match;
      const table = tokens[group];
      return Object.hasOwn(table, name) ? table[name] : match;
    },
  );
}

/**
 * Resolve a node's effective styles for `breakpoint`:
 * base styles → active-breakpoint overrides → design-token references.
 * The result feeds the preview renderer (and, later, the code generators).
 */
export function resolveNodeStyle(
  node: ComponentNode,
  breakpoint: Breakpoint,
  tokens: DesignTokens,
): CSSProperties {
  const merged = mergeResponsiveStyles(node.styles, breakpoint);
  const resolved: Record<string, StyleValue> = {};
  for (const [property, value] of Object.entries(merged)) {
    resolved[property] = resolveTokenReferences(value, tokens);
  }
  // Property names are allowlisted camelCase CSS properties (see
  // style-properties.ts) and values are validated, so this is a safe widening.
  return resolved as CSSProperties;
}
