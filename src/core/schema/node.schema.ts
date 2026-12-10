import { z } from "zod";
import type { OverrideBreakpoint } from "./breakpoint";
import { NODE_DEFINITIONS, NODE_TYPES, type NodeType } from "./node-types";
import { styleMapSchema, type StyleMap } from "./style-properties";

export const NODE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export interface NodeStyles {
  /** Desktop / default styles. */
  base: StyleMap;
  /** Overrides applied at tablet and below (tablet), mobile and below (mobile). */
  responsive?: Partial<Record<OverrideBreakpoint, StyleMap>>;
}

export interface ComponentNode {
  id: string;
  type: NodeType;
  name?: string;
  props: Record<string, unknown>;
  styles: NodeStyles;
  children: ComponentNode[];
}

const nodeStylesSchema = z.strictObject({
  base: styleMapSchema,
  responsive: z
    .strictObject({
      tablet: styleMapSchema.optional(),
      mobile: styleMapSchema.optional(),
    })
    .optional(),
}) satisfies z.ZodType<NodeStyles>;

export const componentNodeSchema: z.ZodType<ComponentNode> = z.lazy(() =>
  z
    .strictObject({
      id: z.string().regex(NODE_ID_PATTERN, "Invalid node id."),
      type: z.enum(NODE_TYPES),
      name: z.string().trim().min(1).max(80).optional(),
      props: z.record(z.string(), z.unknown()),
      styles: nodeStylesSchema,
      children: z.array(componentNodeSchema),
    })
    .superRefine((node, ctx) => {
      const definition = NODE_DEFINITIONS[node.type];

      const props = definition.propsSchema.safeParse(node.props);
      if (!props.success) {
        for (const issue of props.error.issues) {
          ctx.addIssue({
            code: "custom",
            message: issue.message,
            path: ["props", ...issue.path],
          });
        }
      }

      if (!definition.canHaveChildren && node.children.length > 0) {
        ctx.addIssue({
          code: "custom",
          message: `A "${node.type}" node cannot contain children.`,
          path: ["children"],
        });
      }
    }),
);
