import type { Breakpoint } from "../schema/breakpoint";
import type { ComponentDocument } from "../schema/component.schema";
import type { ComponentNode } from "../schema/node.schema";
import {
  NODE_DEFINITIONS,
  isNodeType,
  type NodeType,
} from "../schema/node-types";
import {
  isSafeStyleValue,
  stylePropertySchema,
  type StyleProperty,
  type StyleValue,
} from "../schema/style-properties";
import { findUnknownTokenReference } from "../schema/tokens.schema";
import {
  findNode,
  findParent,
  setNodeName,
  setNodeProps,
  setNodeStyles,
} from "./tree-operations";

/*
 * High-level editor commands: validated, pure functions that the editor store
 * (and, later, the AI builder) call. They never mutate their inputs.
 */

export type CommandResult<T> =
  { ok: true; value: T } | { ok: false; error: string };

export interface Placement {
  parentId: string;
  /** Index among the parent's children (see `moveNode` for move semantics). */
  index: number;
}

export function isContainer(node: ComponentNode): boolean {
  return NODE_DEFINITIONS[node.type].canHaveChildren;
}

// ── Node changes ───────────────────────────────────────────────────────────

export interface NodeChange {
  /** Layer name; null or blank removes it. */
  name?: string | null;
  /** Props to merge; an `undefined` value removes the prop. */
  props?: Record<string, unknown>;
  /** Style declarations for the active breakpoint; null removes one. */
  styles?: Partial<Record<StyleProperty, StyleValue | null>>;
}

const MAX_NAME_LENGTH = 80;

/**
 * Validate and apply a change to one node. Nothing is applied unless the whole
 * change is valid, so the document can never enter an invalid state.
 */
export function applyNodeChange(
  document: ComponentDocument,
  id: string,
  change: NodeChange,
  breakpoint: Breakpoint,
): CommandResult<ComponentDocument> {
  const node = findNode(document.root, id);
  if (!node) return { ok: false, error: `Node "${id}" not found.` };

  let root = document.root;

  if (change.name !== undefined) {
    const name = change.name?.trim() ?? "";
    if (name.length > MAX_NAME_LENGTH) {
      return {
        ok: false,
        error: `Name must be ${MAX_NAME_LENGTH} characters or fewer.`,
      };
    }
    root = setNodeName(root, id, name || undefined);
  }

  if (change.props) {
    const merged = { ...node.props, ...change.props };
    for (const key of Object.keys(merged)) {
      if (merged[key] === undefined) delete merged[key];
    }
    const result = NODE_DEFINITIONS[node.type].propsSchema.safeParse(merged);
    if (!result.success) {
      const issue = result.error.issues[0];
      const field = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      return { ok: false, error: `${field}${issue.message}` };
    }
    root = setNodeProps(root, id, change.props);
  }

  if (change.styles) {
    for (const [property, value] of Object.entries(change.styles)) {
      if (!stylePropertySchema.safeParse(property).success) {
        return {
          ok: false,
          error: `Unsupported style property "${property}".`,
        };
      }
      if (value === null || value === undefined) continue;
      if (!isSafeStyleValue(value)) {
        return { ok: false, error: `Invalid value for ${property}.` };
      }
      if (typeof value === "string") {
        const missing = findUnknownTokenReference(value, document.tokens);
        if (missing)
          return { ok: false, error: `Unknown design token "${missing}".` };
      }
    }
    root = setNodeStyles(root, id, breakpoint, change.styles);
  }

  return { ok: true, value: { ...document, root } };
}

// ── Placement ──────────────────────────────────────────────────────────────

/**
 * Where a newly added node goes: inside the selected container (at the end),
 * after a selected leaf, or at the end of the root when nothing is selected.
 */
export function resolveInsertPlacement(
  root: ComponentNode,
  selectedId: string | null,
): Placement {
  const selected = selectedId ? findNode(root, selectedId) : null;
  if (!selected) return { parentId: root.id, index: root.children.length };

  if (isContainer(selected)) {
    return { parentId: selected.id, index: selected.children.length };
  }
  const location = findParent(root, selected.id);
  return location
    ? { parentId: location.parent.id, index: location.index + 1 }
    : { parentId: root.id, index: root.children.length };
}

/**
 * Where a node added right after `nodeId` goes: the next sibling position in
 * the same parent. Null for the root (it has no siblings) or an unknown id.
 */
export function resolveAfterPlacement(
  root: ComponentNode,
  nodeId: string,
): Placement | null {
  const location = findParent(root, nodeId);
  if (!location) return null;
  return { parentId: location.parent.id, index: location.index + 1 };
}

export type DragPayload =
  { kind: "new"; type: NodeType } | { kind: "move"; id: string };

export type DropPosition = "before" | "after" | "inside";

/**
 * Translate "drop `payload` before/after/inside `targetId`" into a placement,
 * or null when the drop is not allowed (leaf container, own descendant,
 * root, or a no-op move). For moves, `index` follows `moveNode` semantics.
 */
export function resolveDrop(
  root: ComponentNode,
  targetId: string,
  position: DropPosition,
  payload: DragPayload,
): Placement | null {
  const target = findNode(root, targetId);
  if (!target) return null;

  let parentId: string;
  let index: number;
  if (position === "inside") {
    if (!isContainer(target)) return null;
    parentId = target.id;
    index = target.children.length;
  } else {
    const location = findParent(root, targetId);
    if (!location) return null; // Nothing can be placed beside the root.
    parentId = location.parent.id;
    index = location.index + (position === "after" ? 1 : 0);
  }

  const parent = findNode(root, parentId);
  if (!parent || !isContainer(parent)) return null;

  if (payload.kind === "new") {
    return isNodeType(payload.type) ? { parentId, index } : null;
  }

  const dragged = findNode(root, payload.id);
  const origin = dragged ? findParent(root, dragged.id) : null;
  if (!dragged || !origin) return null; // Unknown node, or the root.
  if (findNode(dragged, parentId)) return null; // Into itself or a descendant.

  if (origin.parent.id === parentId && origin.index < index) index -= 1;
  if (origin.parent.id === parentId && origin.index === index) return null;
  return { parentId, index };
}

/** Placement for moving a node one step among its siblings, or null at the edge. */
export function resolveSiblingMove(
  root: ComponentNode,
  id: string,
  delta: -1 | 1,
): Placement | null {
  const location = findParent(root, id);
  if (!location) return null;
  const index = location.index + delta;
  if (index < 0 || index >= location.parent.children.length) return null;
  return { parentId: location.parent.id, index };
}

// ── Responsive settings ────────────────────────────────────────────────────

export const BREAKPOINT_WIDTH_LIMITS: Readonly<
  Record<Breakpoint, { min: number; max: number }>
> = {
  desktop: { min: 320, max: 4000 },
  tablet: { min: 200, max: 4000 },
  mobile: { min: 200, max: 4000 },
};

/**
 * Change one breakpoint's preview/CSS width. The widths must keep the order
 * desktop > tablet > mobile, mirroring the document schema.
 */
export function setBreakpointWidth(
  document: ComponentDocument,
  breakpoint: Breakpoint,
  width: number,
): CommandResult<ComponentDocument> {
  const { min, max } = BREAKPOINT_WIDTH_LIMITS[breakpoint];
  if (!Number.isInteger(width) || width < min || width > max) {
    return {
      ok: false,
      error: `Width must be a whole number from ${min} to ${max}.`,
    };
  }
  const next = { ...document.breakpoints, [breakpoint]: width };
  if (!(next.desktop > next.tablet && next.tablet > next.mobile)) {
    return {
      ok: false,
      error: "Widths must decrease from desktop to tablet to mobile.",
    };
  }
  if (width === document.breakpoints[breakpoint]) {
    return { ok: true, value: document };
  }
  return { ok: true, value: { ...document, breakpoints: next } };
}

/** Remove every override a node has at `breakpoint` (desktop has none). */
export function clearBreakpointOverrides(
  document: ComponentDocument,
  id: string,
  breakpoint: Breakpoint,
): CommandResult<ComponentDocument> {
  const node = findNode(document.root, id);
  if (!node) return { ok: false, error: `Node "${id}" not found.` };
  if (breakpoint === "desktop") {
    return { ok: false, error: "Desktop styles are the base, not overrides." };
  }
  const layer = node.styles.responsive?.[breakpoint];
  if (!layer || Object.keys(layer).length === 0) {
    return { ok: true, value: document };
  }
  const patch = Object.fromEntries(
    Object.keys(layer).map((property) => [property, null]),
  );
  return {
    ok: true,
    value: {
      ...document,
      root: setNodeStyles(document.root, id, breakpoint, patch),
    },
  };
}
