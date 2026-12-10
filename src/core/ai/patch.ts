import { z } from "zod";
import { applyNodeChange } from "../editor/commands";
import {
  TreeOperationError,
  insertNode,
  moveNode,
  removeNode,
} from "../editor/tree-operations";
import {
  parseComponentDocument,
  type ComponentDocument,
} from "../schema/component.schema";
import { componentNodeSchema, type ComponentNode } from "../schema/node.schema";
import {
  stylePropertySchema,
  styleValueSchema,
  type StyleProperty,
  type StyleValue,
} from "../schema/style-properties";
import { materializeNode, newBudget, DraftError } from "./draft";
import { formatIssues } from "./format-issues";

/*
 * Targeted modification of an existing document. The model proposes a small
 * list of operations; they are validated, given fresh node ids, and applied
 * through the same commands the editor uses. Nothing is applied unless every
 * operation, and the resulting document, are valid.
 */

export const MAX_PATCH_OPERATIONS = 50;

const nodeId = z.string().min(1).max(64);
const styleLayer = z.partialRecord(
  stylePropertySchema,
  z.union([styleValueSchema, z.null()]),
);

export type StyleLayerPatch = Partial<Record<StyleProperty, StyleValue | null>>;

function operationSchema<N extends z.ZodType>(node: N) {
  return z.discriminatedUnion("op", [
    z.strictObject({
      op: z.literal("updateNode"),
      id: nodeId,
      name: z.string().max(80).nullable().optional(),
      props: z.record(z.string(), z.unknown()).optional(),
      /** `null` removes a declaration; `base` is the desktop layer. */
      styles: z
        .strictObject({
          base: styleLayer.optional(),
          tablet: styleLayer.optional(),
          mobile: styleLayer.optional(),
        })
        .optional(),
    }),
    z.strictObject({
      op: z.literal("insertNode"),
      parentId: nodeId,
      index: z.number().int().min(0).optional(),
      node,
    }),
    z.strictObject({ op: z.literal("removeNode"), id: nodeId }),
    z.strictObject({
      op: z.literal("moveNode"),
      id: nodeId,
      parentId: nodeId,
      index: z.number().int().min(0),
    }),
  ]);
}

const draftOperationSchema = operationSchema(z.unknown());
const resolvedOperationSchema = operationSchema(componentNodeSchema);

export type DraftOperation = z.infer<typeof draftOperationSchema>;
export type ResolvedOperation =
  | Exclude<z.infer<typeof resolvedOperationSchema>, { op: "insertNode" }>
  | {
      op: "insertNode";
      parentId: string;
      index?: number;
      node: ComponentNode;
    };

export interface ResolvedPatch {
  operations: ResolvedOperation[];
}

/** Schema for a patch that crossed a trust boundary (e.g. an API response). */
export const resolvedPatchSchema = z.strictObject({
  operations: z.array(resolvedOperationSchema).max(MAX_PATCH_OPERATIONS),
}) as unknown as z.ZodType<ResolvedPatch>;

const draftPatchSchema = z.strictObject({
  summary: z.string().max(300).optional(),
  operations: z.array(draftOperationSchema).max(MAX_PATCH_OPERATIONS),
});

/** Validate model output as a patch and give inserted nodes real ids. */
export function resolvePatch(raw: unknown):
  | { ok: true; summary?: string; patch: ResolvedPatch }
  | {
      ok: false;
      error: string;
    } {
  const parsed = draftPatchSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: formatIssues(parsed.error) };

  const budget = newBudget();
  const operations: ResolvedOperation[] = [];
  try {
    parsed.data.operations.forEach((operation, index) => {
      if (operation.op === "insertNode") {
        operations.push({
          ...operation,
          node: materializeNode(
            operation.node,
            `operations[${index}].node`,
            budget,
          ),
        });
      } else {
        operations.push(operation);
      }
    });
  } catch (error) {
    if (error instanceof DraftError) return { ok: false, error: error.message };
    throw error;
  }
  return { ok: true, summary: parsed.data.summary, patch: { operations } };
}

export type PatchResult =
  { ok: true; value: ComponentDocument } | { ok: false; error: string };

/**
 * Apply a resolved patch to `document`. All-or-nothing: on any failure the
 * input is untouched and the error names the offending operation.
 */
export function applyPatch(
  document: ComponentDocument,
  patch: ResolvedPatch,
): PatchResult {
  let current = document;

  for (const [index, operation] of patch.operations.entries()) {
    const label = `operations[${index}] (${operation.op})`;
    try {
      switch (operation.op) {
        case "insertNode": {
          current = {
            ...current,
            root: insertNode(
              current.root,
              operation.parentId,
              operation.node,
              operation.index,
            ),
          };
          break;
        }
        case "removeNode": {
          current = {
            ...current,
            root: removeNode(current.root, operation.id),
          };
          break;
        }
        case "moveNode": {
          current = {
            ...current,
            root: moveNode(
              current.root,
              operation.id,
              operation.parentId,
              operation.index,
            ),
          };
          break;
        }
        case "updateNode": {
          if (operation.name !== undefined || operation.props !== undefined) {
            const result = applyNodeChange(
              current,
              operation.id,
              { name: operation.name, props: operation.props },
              "desktop",
            );
            if (!result.ok)
              return { ok: false, error: `${label}: ${result.error}` };
            current = result.value;
          }
          const layers = [
            ["desktop", operation.styles?.base],
            ["tablet", operation.styles?.tablet],
            ["mobile", operation.styles?.mobile],
          ] as const;
          for (const [breakpoint, styles] of layers) {
            if (!styles || Object.keys(styles).length === 0) continue;
            const result = applyNodeChange(
              current,
              operation.id,
              { styles },
              breakpoint,
            );
            if (!result.ok)
              return { ok: false, error: `${label}: ${result.error}` };
            current = result.value;
          }
          break;
        }
      }
    } catch (error) {
      if (error instanceof TreeOperationError) {
        return { ok: false, error: `${label}: ${error.message}` };
      }
      throw error;
    }
  }

  // The whole document must still satisfy the schema (token references,
  // limits, props of inserted nodes, ...).
  const checked = parseComponentDocument(current);
  if (!checked.success) {
    return { ok: false, error: formatIssues(checked.error) };
  }
  return { ok: true, value: checked.data };
}
