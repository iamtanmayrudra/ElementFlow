import type { ReactElement } from "react";
import type { Breakpoint } from "../schema/breakpoint";
import type { ComponentDocument } from "../schema/component.schema";
import type { ComponentNode } from "../schema/node.schema";
import { NODE_DEFINITIONS, isNodeType } from "../schema/node-types";
import type { DesignTokens } from "../schema/tokens.schema";
import { COMPONENT_REGISTRY } from "./component-registry";
import { resolveNodeStyle } from "./style-resolver";

export interface ComponentRendererProps {
  /** A document that has passed `parseComponentDocument`. */
  document: ComponentDocument;
  /** Breakpoint whose style overrides are applied. Defaults to desktop. */
  breakpoint?: Breakpoint;
  /** Allow links/form controls to behave normally. Off in the editor canvas. */
  interactive?: boolean;
}

interface RenderContext {
  breakpoint: Breakpoint;
  tokens: DesignTokens;
  interactive: boolean;
}

/**
 * Props are re-validated per node, and a node whose props fail falls back to
 * its type's defaults, so unvalidated values are never handed to the registry.
 */
function resolveProps(node: ComponentNode): Record<string, unknown> {
  const definition = NODE_DEFINITIONS[node.type];
  const result = definition.propsSchema.safeParse(node.props);
  return result.success ? result.data : definition.defaultProps;
}

function RenderNode({
  node,
  ctx,
}: {
  node: ComponentNode;
  ctx: RenderContext;
}): ReactElement | null {
  // Only registered node types render; anything else is dropped.
  if (!isNodeType(node.type)) return null;

  const render = COMPONENT_REGISTRY[node.type];
  return render({
    node,
    props: resolveProps(node),
    style: resolveNodeStyle(node, ctx.breakpoint, ctx.tokens),
    interactive: ctx.interactive,
    children: node.children.map((child) => (
      <RenderNode key={child.id} node={child} ctx={ctx} />
    )),
  });
}

export function ComponentRenderer({
  document,
  breakpoint = "desktop",
  interactive = false,
}: ComponentRendererProps) {
  return (
    <RenderNode
      node={document.root}
      ctx={{ breakpoint, tokens: document.tokens, interactive }}
    />
  );
}
