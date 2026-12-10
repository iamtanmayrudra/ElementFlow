import type { ComponentNode } from "../schema/node.schema";
import { NODE_DEFINITIONS, type NodeType } from "../schema/node-types";

/** Stable, URL-safe node id (e.g. `n_3f9a1c07b2de`). Never reused after deletion. */
export function createNodeId(): string {
  return `n_${globalThis.crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;
}

export interface CreateNodeOptions {
  id?: string;
  name?: string;
  props?: Record<string, unknown>;
  styles?: ComponentNode["styles"]["base"];
}

/** Create a node of `type` populated with that type's default props and styles. */
export function createNode(
  type: NodeType,
  options: CreateNodeOptions = {},
): ComponentNode {
  const definition = NODE_DEFINITIONS[type];
  return {
    id: options.id ?? createNodeId(),
    type,
    ...(options.name ? { name: options.name } : {}),
    props: { ...definition.defaultProps, ...options.props },
    styles: { base: { ...definition.defaultStyles, ...options.styles } },
    children: [],
  };
}
