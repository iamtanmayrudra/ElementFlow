import { OVERRIDE_BREAKPOINTS } from "../schema/breakpoint";
import type { ComponentDocument } from "../schema/component.schema";
import type { ComponentNode } from "../schema/node.schema";
import {
  UNITLESS_STYLE_PROPERTIES,
  isSafeStyleValue,
  type StyleMap,
  type StyleProperty,
  type StyleValue,
} from "../schema/style-properties";
import { resolveTokenReferences } from "../renderer/style-resolver";

/**
 * Deterministic class name for a node. Node ids are restricted to
 * `[A-Za-z0-9_-]`, so the result is always a valid CSS identifier.
 */
export function nodeClassName(nodeId: string): string {
  return `cf-${nodeId}`;
}

const kebab = (property: string) =>
  property.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function toDeclarations(
  styles: StyleMap | undefined,
  document: ComponentDocument,
): string[] {
  const out: string[] = [];
  for (const [property, raw] of Object.entries(styles ?? {}) as [
    StyleProperty,
    StyleValue,
  ][]) {
    const value = resolveTokenReferences(raw, document.tokens);
    // Defence in depth: values were validated on input, but token values and
    // hand-built documents also end up in generated CSS.
    if (!isSafeStyleValue(value)) continue;
    const text =
      typeof value === "number" && !UNITLESS_STYLE_PROPERTIES.has(property)
        ? value === 0
          ? "0"
          : `${value}px`
        : String(value);
    out.push(`${kebab(property)}: ${text};`);
  }
  return out;
}

function collect(root: ComponentNode): ComponentNode[] {
  const nodes: ComponentNode[] = [];
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop()!;
    nodes.push(node);
    for (let i = node.children.length - 1; i >= 0; i--) {
      stack.push(node.children[i]);
    }
  }
  return nodes;
}

function rule(selector: string, declarations: string[], indent: string) {
  const inner = declarations.map((d) => `${indent}  ${d}`).join("\n");
  return `${indent}${selector} {\n${inner}\n${indent}}`;
}

/**
 * Responsive CSS for a document: base (desktop) rules first, then one
 * `max-width` media query per override breakpoint, widest first so narrower
 * queries win the cascade. The widths come from the document's breakpoints.
 *
 * This is the single source of truth for responsive output; the preview
 * renderer applies the same cascade through `mergeResponsiveStyles`.
 */
export function generateResponsiveCss(document: ComponentDocument): string {
  const nodes = collect(document.root);
  const blocks: string[] = [];

  const base = nodes.flatMap((node) => {
    const declarations = toDeclarations(node.styles.base, document);
    return declarations.length > 0
      ? [rule(`.${nodeClassName(node.id)}`, declarations, "")]
      : [];
  });
  blocks.push(...base);

  for (const breakpoint of OVERRIDE_BREAKPOINTS) {
    const rules = nodes.flatMap((node) => {
      const declarations = toDeclarations(
        node.styles.responsive?.[breakpoint],
        document,
      );
      return declarations.length > 0
        ? [rule(`.${nodeClassName(node.id)}`, declarations, "  ")]
        : [];
    });
    if (rules.length === 0) continue;
    const width = document.breakpoints[breakpoint];
    blocks.push(`@media (max-width: ${width}px) {\n${rules.join("\n")}\n}`);
  }

  return blocks.join("\n\n") + (blocks.length > 0 ? "\n" : "");
}
