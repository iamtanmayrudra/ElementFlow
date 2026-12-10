import { createNode, createNodeId } from "../editor/node-factory";
import type { OverrideBreakpoint } from "../schema/breakpoint";
import { MAX_NODE_COUNT, MAX_TREE_DEPTH } from "../schema/component.schema";
import type { ComponentNode } from "../schema/node.schema";
import { NODE_TYPES, isNodeType } from "../schema/node-types";
import type { StyleMap } from "../schema/style-properties";

/**
 * A *draft* node is what the model writes: no ids, props and styles optional,
 * styles keyed `base` / `tablet` / `mobile`. `materializeNode` turns it into a
 * real node (fresh ids, type defaults applied). Content is validated later by
 * the document schema, so each rule lives in exactly one place.
 */

export class DraftError extends Error {
  readonly path: string;
  constructor(path: string, message: string) {
    super(`${path}: ${message}`);
    this.name = "DraftError";
    this.path = path;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asStyleMap(value: unknown, path: string): StyleMap {
  if (value === undefined) return {};
  if (!isRecord(value)) throw new DraftError(path, "must be an object.");
  return value as StyleMap;
}

export interface MaterializeBudget {
  nodes: number;
}

export function newBudget(): MaterializeBudget {
  return { nodes: 0 };
}

/** Build a real node (and subtree) from model output. Throws `DraftError`. */
export function materializeNode(
  draft: unknown,
  path = "root",
  budget: MaterializeBudget = newBudget(),
  depth = 1,
): ComponentNode {
  if (!isRecord(draft)) throw new DraftError(path, "must be an object.");
  if (depth > MAX_TREE_DEPTH) {
    throw new DraftError(
      path,
      `is nested deeper than ${MAX_TREE_DEPTH} levels.`,
    );
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_NODE_COUNT) {
    throw new DraftError(path, `exceeds ${MAX_NODE_COUNT} nodes.`);
  }

  const { type } = draft;
  if (typeof type !== "string" || !isNodeType(type)) {
    throw new DraftError(
      `${path}.type`,
      `"${String(type)}" is not a supported node type. Use one of: ${NODE_TYPES.join(", ")}.`,
    );
  }

  const props = draft.props;
  if (props !== undefined && !isRecord(props)) {
    throw new DraftError(`${path}.props`, "must be an object.");
  }

  const name = typeof draft.name === "string" ? draft.name.trim() : undefined;
  const styles = draft.styles;
  if (styles !== undefined && !isRecord(styles)) {
    throw new DraftError(`${path}.styles`, "must be an object.");
  }

  const node = createNode(type, {
    id: createNodeId(),
    ...(name ? { name: name.slice(0, 80) } : {}),
    props,
    styles: asStyleMap(styles?.base, `${path}.styles.base`),
  });

  const responsive: Partial<Record<OverrideBreakpoint, StyleMap>> = {};
  for (const breakpoint of ["tablet", "mobile"] as const) {
    const layer = asStyleMap(
      styles?.[breakpoint],
      `${path}.styles.${breakpoint}`,
    );
    if (Object.keys(layer).length > 0) responsive[breakpoint] = layer;
  }
  if (Object.keys(responsive).length > 0) node.styles.responsive = responsive;

  const children = draft.children;
  if (children !== undefined) {
    if (!Array.isArray(children)) {
      throw new DraftError(`${path}.children`, "must be an array.");
    }
    node.children = children.map((child, index) =>
      materializeNode(child, `${path}.children[${index}]`, budget, depth + 1),
    );
  }
  return node;
}
