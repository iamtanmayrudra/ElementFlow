import { z } from "zod";
import { DEFAULT_BREAKPOINT_WIDTHS } from "./breakpoint";
import { componentNodeSchema, type ComponentNode } from "./node.schema";
import { CURRENT_SCHEMA_VERSION } from "./schema-version";
import {
  TOKEN_REFERENCE,
  designTokensSchema,
  isTokenGroup,
  type DesignTokens,
} from "./tokens.schema";

export const MAX_TREE_DEPTH = 32;
export const MAX_NODE_COUNT = 2000;

const breakpointWidthsSchema = z
  .strictObject({
    desktop: z.number().int().min(320).max(4000),
    tablet: z.number().int().min(200).max(4000),
    mobile: z.number().int().min(200).max(4000),
  })
  .refine(
    (w) => w.desktop > w.tablet && w.tablet > w.mobile,
    "Breakpoint widths must satisfy desktop > tablet > mobile.",
  );

export interface ComponentDocument {
  id: string;
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  name: string;
  root: ComponentNode;
  tokens: DesignTokens;
  /** Preview widths in px for each breakpoint. */
  breakpoints: { desktop: number; tablet: number; mobile: number };
  createdAt?: string;
  updatedAt?: string;
}

export const componentDocumentSchema = z
  .strictObject({
    id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, "Invalid document id."),
    schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
    name: z.string().trim().min(1).max(100),
    root: componentNodeSchema,
    tokens: designTokensSchema.default(() => designTokensSchema.parse({})),
    breakpoints: breakpointWidthsSchema.default({
      ...DEFAULT_BREAKPOINT_WIDTHS,
    }),
    createdAt: z.iso.datetime().optional(),
    updatedAt: z.iso.datetime().optional(),
  })
  .superRefine((doc, ctx) => {
    const seen = new Set<string>();
    let count = 0;

    const visit = (
      node: ComponentNode,
      depth: number,
      path: (string | number)[],
    ) => {
      count += 1;

      if (seen.has(node.id)) {
        ctx.addIssue({
          code: "custom",
          message: `Duplicate node id "${node.id}".`,
          path: [...path, "id"],
        });
      }
      seen.add(node.id);

      if (depth > MAX_TREE_DEPTH) {
        ctx.addIssue({
          code: "custom",
          message: `Tree is nested deeper than ${MAX_TREE_DEPTH} levels.`,
          path,
        });
        return; // Do not descend further into an over-deep tree.
      }

      checkTokenReferences(node, doc.tokens, ctx, path);
      node.children.forEach((child, i) =>
        visit(child, depth + 1, [...path, "children", i]),
      );
    };

    visit(doc.root, 1, ["root"]);

    if (count > MAX_NODE_COUNT) {
      ctx.addIssue({
        code: "custom",
        message: `Document has more than ${MAX_NODE_COUNT} nodes.`,
        path: ["root"],
      });
    }
  }) satisfies z.ZodType<ComponentDocument, unknown>;

function checkTokenReferences(
  node: ComponentNode,
  tokens: DesignTokens,
  ctx: z.RefinementCtx,
  path: (string | number)[],
): void {
  type Layer = { prefix: string[]; map: Record<string, unknown> };
  const layers: Layer[] = [{ prefix: ["base"], map: node.styles.base }];
  for (const [bp, map] of Object.entries(node.styles.responsive ?? {})) {
    layers.push({ prefix: ["responsive", bp], map: map ?? {} });
  }

  for (const { prefix, map } of layers) {
    for (const [property, value] of Object.entries(map)) {
      if (typeof value !== "string") continue;
      for (const [, group, name] of value.matchAll(TOKEN_REFERENCE)) {
        if (isTokenGroup(group) && Object.hasOwn(tokens[group], name)) continue;
        ctx.addIssue({
          code: "custom",
          message: `Unknown design token "${group}.${name}".`,
          path: [...path, "styles", ...prefix, property],
        });
      }
    }
  }
}

/**
 * Cheap, iterative pre-check on untrusted JSON so a maliciously deep or huge
 * tree is rejected *before* the recursive Zod parse walks it.
 */
function exceedsTreeLimits(root: unknown): string | null {
  const stack: [unknown, number][] = [[root, 1]];
  let count = 0;

  while (stack.length > 0) {
    const [value, depth] = stack.pop()!;
    if (typeof value !== "object" || value === null) continue;

    count += 1;
    if (count > MAX_NODE_COUNT) {
      return `Document has more than ${MAX_NODE_COUNT} nodes.`;
    }
    if (depth > MAX_TREE_DEPTH) {
      return `Tree is nested deeper than ${MAX_TREE_DEPTH} levels.`;
    }

    const children = (value as { children?: unknown }).children;
    if (Array.isArray(children)) {
      for (const child of children) stack.push([child, depth + 1]);
    }
  }
  return null;
}

export type ParseResult =
  | { success: true; data: ComponentDocument }
  | { success: false; error: z.ZodError | { message: string } };

/**
 * Validate an untrusted value (AI output, storage, import, API payload) as a
 * component document. Always use this instead of parsing with the raw schema.
 */
export function parseComponentDocument(input: unknown): ParseResult {
  const root =
    typeof input === "object" && input !== null
      ? (input as { root?: unknown }).root
      : undefined;

  const limitError = exceedsTreeLimits(root);
  if (limitError) return { success: false, error: { message: limitError } };

  const result = componentDocumentSchema.safeParse(input);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, error: result.error };
}
