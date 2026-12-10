import type { Breakpoint, OverrideBreakpoint } from "../schema/breakpoint";
import type { ComponentNode } from "../schema/node.schema";
import { NODE_DEFINITIONS } from "../schema/node-types";
import type { StyleMap, StyleProperty } from "../schema/style-properties";
import { createNodeId } from "./node-factory";

/*
 * Pure, immutable operations on a component tree. Every function returns a new
 * root and structurally shares untouched subtrees, so React can skip
 * re-rendering unaffected branches. Invalid operations throw
 * `TreeOperationError`; the editor store decides how to surface it.
 */

export type TreeErrorCode =
  | "NOT_FOUND"
  | "CANNOT_MODIFY_ROOT"
  | "NOT_A_CONTAINER"
  | "DUPLICATE_ID"
  | "INVALID_MOVE"
  | "INVALID_INDEX";

export class TreeOperationError extends Error {
  constructor(
    readonly code: TreeErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "TreeOperationError";
  }
}

// ── Queries ────────────────────────────────────────────────────────────────

export function walkTree(
  root: ComponentNode,
  visit: (
    node: ComponentNode,
    parent: ComponentNode | null,
    depth: number,
  ) => void,
): void {
  const recurse = (
    node: ComponentNode,
    parent: ComponentNode | null,
    depth: number,
  ) => {
    visit(node, parent, depth);
    for (const child of node.children) recurse(child, node, depth + 1);
  };
  recurse(root, null, 0);
}

export function findNode(
  root: ComponentNode,
  id: string,
): ComponentNode | null {
  if (root.id === id) return root;
  for (const child of root.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

export function findParent(
  root: ComponentNode,
  id: string,
): { parent: ComponentNode; index: number } | null {
  for (const [index, child] of root.children.entries()) {
    if (child.id === id) return { parent: root, index };
    const found = findParent(child, id);
    if (found) return found;
  }
  return null;
}

/** Ids from the root down to `id` (inclusive), or null if absent. */
export function getNodePath(root: ComponentNode, id: string): string[] | null {
  if (root.id === id) return [root.id];
  for (const child of root.children) {
    const path = getNodePath(child, id);
    if (path) return [root.id, ...path];
  }
  return null;
}

export function collectIds(root: ComponentNode): Set<string> {
  const ids = new Set<string>();
  walkTree(root, (node) => ids.add(node.id));
  return ids;
}

export function countNodes(root: ComponentNode): number {
  let count = 0;
  walkTree(root, () => (count += 1));
  return count;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function requireNode(root: ComponentNode, id: string): ComponentNode {
  const node = findNode(root, id);
  if (!node)
    throw new TreeOperationError("NOT_FOUND", `Node "${id}" not found.`);
  return node;
}

/** Rebuild the path to `id`, replacing that node with `replace(node)`. */
function mapNode(
  root: ComponentNode,
  id: string,
  replace: (node: ComponentNode) => ComponentNode,
): ComponentNode {
  if (root.id === id) return replace(root);

  let changed = false;
  const children = root.children.map((child) => {
    const next = mapNode(child, id, replace);
    if (next !== child) changed = true;
    return next;
  });
  return changed ? { ...root, children } : root;
}

function insertAt<T>(items: readonly T[], item: T, index?: number): T[] {
  const at = index ?? items.length;
  if (!Number.isInteger(at) || at < 0 || at > items.length) {
    throw new TreeOperationError(
      "INVALID_INDEX",
      `Index ${String(index)} is out of range (0-${items.length}).`,
    );
  }
  return [...items.slice(0, at), item, ...items.slice(at)];
}

/** Deep-clone a subtree assigning fresh ids. */
function cloneWithNewIds(
  node: ComponentNode,
  newId: () => string,
): ComponentNode {
  return {
    ...structuredClone({ ...node, children: [] }),
    id: newId(),
    children: node.children.map((child) => cloneWithNewIds(child, newId)),
  };
}

// ── Mutations ──────────────────────────────────────────────────────────────

export function insertNode(
  root: ComponentNode,
  parentId: string,
  node: ComponentNode,
  index?: number,
): ComponentNode {
  const parent = requireNode(root, parentId);
  if (!NODE_DEFINITIONS[parent.type].canHaveChildren) {
    throw new TreeOperationError(
      "NOT_A_CONTAINER",
      `A "${parent.type}" node cannot contain children.`,
    );
  }

  const existing = collectIds(root);
  const clashing = [...collectIds(node)].find((id) => existing.has(id));
  if (clashing) {
    throw new TreeOperationError(
      "DUPLICATE_ID",
      `Node id "${clashing}" already exists.`,
    );
  }

  return mapNode(root, parentId, (target) => ({
    ...target,
    children: insertAt(target.children, node, index),
  }));
}

export function removeNode(root: ComponentNode, id: string): ComponentNode {
  if (root.id === id) {
    throw new TreeOperationError(
      "CANNOT_MODIFY_ROOT",
      "The root node cannot be removed.",
    );
  }
  const location = findParent(root, id);
  if (!location)
    throw new TreeOperationError("NOT_FOUND", `Node "${id}" not found.`);

  return mapNode(root, location.parent.id, (parent) => ({
    ...parent,
    children: parent.children.filter((child) => child.id !== id),
  }));
}

export function updateNode(
  root: ComponentNode,
  id: string,
  update: (node: ComponentNode) => ComponentNode,
): ComponentNode {
  requireNode(root, id);
  return mapNode(root, id, (node) => {
    const next = update(node);
    if (next.id !== node.id) {
      throw new TreeOperationError("DUPLICATE_ID", "Node ids are immutable.");
    }
    return next;
  });
}

export function setNodeName(
  root: ComponentNode,
  id: string,
  name: string | undefined,
): ComponentNode {
  return updateNode(root, id, (node) => {
    const next = { ...node };
    if (name) next.name = name;
    else delete next.name;
    return next;
  });
}

/** Merge `props` into the node's props. An `undefined` value removes the key. */
export function setNodeProps(
  root: ComponentNode,
  id: string,
  props: Record<string, unknown>,
): ComponentNode {
  return updateNode(root, id, (node) => {
    const next = { ...node.props, ...props };
    for (const key of Object.keys(next)) {
      if (next[key] === undefined) delete next[key];
    }
    return { ...node, props: next };
  });
}

/**
 * Merge style declarations into one breakpoint layer. A `null` value removes
 * the declaration, restoring inheritance from the layer below.
 */
export function setNodeStyles(
  root: ComponentNode,
  id: string,
  breakpoint: Breakpoint,
  patch: Partial<Record<StyleProperty, string | number | null>>,
): ComponentNode {
  const applyPatch = (layer: StyleMap | undefined): StyleMap => {
    const next: StyleMap = { ...layer };
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === undefined)
        delete next[key as StyleProperty];
      else next[key as StyleProperty] = value;
    }
    return next;
  };

  return updateNode(root, id, (node) => {
    if (breakpoint === "desktop") {
      return {
        ...node,
        styles: { ...node.styles, base: applyPatch(node.styles.base) },
      };
    }
    const bp: OverrideBreakpoint = breakpoint;
    const layer = applyPatch(node.styles.responsive?.[bp]);
    const responsive = { ...node.styles.responsive };
    if (Object.keys(layer).length === 0) delete responsive[bp];
    else responsive[bp] = layer;

    const styles = { ...node.styles };
    if (Object.keys(responsive).length > 0) styles.responsive = responsive;
    else delete styles.responsive;
    return { ...node, styles };
  });
}

/** Clone a node (and its subtree, with new ids) directly after the original. */
export function duplicateNode(
  root: ComponentNode,
  id: string,
  newId: () => string = createNodeId,
): { root: ComponentNode; newId: string } {
  if (root.id === id) {
    throw new TreeOperationError(
      "CANNOT_MODIFY_ROOT",
      "The root node cannot be duplicated.",
    );
  }
  const original = requireNode(root, id);
  const location = findParent(root, id)!;

  const taken = collectIds(root);
  const uniqueId = () => {
    let candidate = newId();
    while (taken.has(candidate)) candidate = newId();
    taken.add(candidate);
    return candidate;
  };
  const copy = cloneWithNewIds(original, uniqueId);

  const next = mapNode(root, location.parent.id, (parent) => ({
    ...parent,
    children: insertAt(parent.children, copy, location.index + 1),
  }));
  return { root: next, newId: copy.id };
}

/**
 * Move a node under `newParentId`. `index` is the position among the new
 * parent's children *after* the node has been detached (so moving within the
 * same parent behaves like "remove, then insert at index").
 */
export function moveNode(
  root: ComponentNode,
  id: string,
  newParentId: string,
  index?: number,
): ComponentNode {
  if (root.id === id) {
    throw new TreeOperationError(
      "CANNOT_MODIFY_ROOT",
      "The root node cannot be moved.",
    );
  }
  const node = requireNode(root, id);
  requireNode(root, newParentId);

  if (findNode(node, newParentId)) {
    throw new TreeOperationError(
      "INVALID_MOVE",
      "A node cannot be moved into itself or one of its descendants.",
    );
  }

  const detached = removeNode(root, id);
  return insertNode(detached, newParentId, node, index);
}
