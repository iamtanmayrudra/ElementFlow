import type { ComponentNode } from "./node.schema";
import { NODE_DEFINITIONS, NODE_TYPES, type NodeType } from "./node-types";

/*
 * Which elements an account may add. Free accounts get a basic set; the rest
 * need Pro. Existing elements are never removed: a free account can keep and
 * edit a Pro element that is already in a component, but cannot add more.
 */

export type AccountPlan = "free" | "pro";

export const FREE_ELEMENT_TYPES = [
  "section",
  "container",
  "flex",
  "heading",
  "paragraph",
  "button",
  "link",
  "image",
  "icon",
  "divider",
] as const satisfies readonly NodeType[];

const FREE_SET: ReadonlySet<NodeType> = new Set<NodeType>(FREE_ELEMENT_TYPES);

export const PRO_ELEMENT_TYPES: readonly NodeType[] = NODE_TYPES.filter(
  (type) => !FREE_SET.has(type),
);

export function isElementAllowed(plan: AccountPlan, type: NodeType): boolean {
  return plan === "pro" || FREE_SET.has(type);
}

function countTypes(root: ComponentNode | null): Map<NodeType, number> {
  const counts = new Map<NodeType, number>();
  const visit = (node: ComponentNode) => {
    counts.set(node.type, (counts.get(node.type) ?? 0) + 1);
    node.children.forEach(visit);
  };
  if (root) visit(root);
  return counts;
}

/**
 * Pro element types the new tree has more of than the baseline does. A tree
 * with no baseline (a new component) counts every Pro element as added.
 */
export function proElementsAdded(
  baseline: ComponentNode | null,
  next: ComponentNode,
): NodeType[] {
  const before = countTypes(baseline);
  const after = countTypes(next);
  return PRO_ELEMENT_TYPES.filter(
    (type) => (after.get(type) ?? 0) > (before.get(type) ?? 0),
  );
}

export function proElementLabels(types: readonly NodeType[]): string {
  return types.map((type) => NODE_DEFINITIONS[type].label).join(", ");
}
