import { z } from "zod";
import type { StyleMap } from "./style-properties";
import { safeHrefSchema, safeImageSrcSchema } from "./url";

/** Every node type the editor, renderer and generators understand. */
export const NODE_TYPES = [
  "section",
  "container",
  "flex",
  "grid",
  "heading",
  "paragraph",
  "button",
  "link",
  "image",
  "icon",
  "card",
  "badge",
  "divider",
  "input",
  "textarea",
  "checkbox",
  "select",
  "accordion",
] as const;

export type NodeType = (typeof NODE_TYPES)[number];

export type NodeCategory =
  "layout" | "typography" | "actions" | "media" | "content" | "forms";

/** Icons are an allowlist so every generator can map them to real markup. */
export const ICON_NAMES = [
  "star",
  "check",
  "arrow-right",
  "mail",
  "heart",
  "zap",
  "shield",
  "globe",
  "search",
  "user",
  "users",
  "bell",
  "calendar",
  "clock",
  "map-pin",
  "phone",
  "lock",
  "shopping-cart",
  "credit-card",
  "download",
  "upload",
  "settings",
  "house",
  "thumbs-up",
  "trending-up",
  "sparkles",
  "camera",
  "cloud",
] as const;
export type IconName = (typeof ICON_NAMES)[number];

export const INPUT_TYPES = [
  "text",
  "email",
  "password",
  "number",
  "tel",
  "url",
  "search",
] as const;

const shortText = z.string().max(200);
const label = z
  .string()
  .min(1, "A label is required for accessibility.")
  .max(120);
const fieldName = z
  .string()
  .regex(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/, "Invalid field name.");

const emptyProps = z.strictObject({});

export type NodeProps = Record<string, unknown>;

export interface NodeDefinition {
  type: NodeType;
  label: string;
  category: NodeCategory;
  /** Whether other nodes may be nested inside. */
  canHaveChildren: boolean;
  propsSchema: z.ZodType<NodeProps>;
  defaultProps: NodeProps;
  /** Applied when a node is created in the editor; never at render time. */
  defaultStyles: StyleMap;
}

export const NODE_DEFINITIONS: Readonly<Record<NodeType, NodeDefinition>> = {
  section: {
    type: "section",
    label: "Section",
    category: "layout",
    canHaveChildren: true,
    propsSchema: emptyProps,
    defaultProps: {},
    defaultStyles: {
      display: "flex",
      flexDirection: "column",
      gap: "16px",
      padding: "48px 24px",
      width: "100%",
    },
  },
  container: {
    type: "container",
    label: "Container",
    category: "layout",
    canHaveChildren: true,
    propsSchema: emptyProps,
    defaultProps: {},
    defaultStyles: { display: "block", maxWidth: "1100px", margin: "0 auto" },
  },
  flex: {
    type: "flex",
    label: "Flex",
    category: "layout",
    canHaveChildren: true,
    propsSchema: emptyProps,
    defaultProps: {},
    defaultStyles: {
      display: "flex",
      flexDirection: "row",
      gap: "16px",
      alignItems: "center",
    },
  },
  grid: {
    type: "grid",
    label: "Grid",
    category: "layout",
    canHaveChildren: true,
    propsSchema: emptyProps,
    defaultProps: {},
    defaultStyles: {
      display: "grid",
      gridTemplateColumns: "repeat(3, 1fr)",
      gap: "16px",
    },
  },
  heading: {
    type: "heading",
    label: "Heading",
    category: "typography",
    canHaveChildren: false,
    propsSchema: z.strictObject({
      text: z.string().min(1).max(200),
      level: z.number().int().min(1).max(6),
    }),
    defaultProps: { text: "Heading", level: 2 },
    defaultStyles: {
      fontSize: "32px",
      fontWeight: 700,
      lineHeight: 1.2,
      margin: 0,
    },
  },
  paragraph: {
    type: "paragraph",
    label: "Paragraph",
    category: "typography",
    canHaveChildren: false,
    propsSchema: z.strictObject({ text: z.string().max(2000) }),
    defaultProps: { text: "Write something here." },
    defaultStyles: { fontSize: "16px", lineHeight: 1.6, margin: 0 },
  },
  button: {
    type: "button",
    label: "Button",
    category: "actions",
    canHaveChildren: false,
    propsSchema: z.strictObject({ label: z.string().min(1).max(80) }),
    defaultProps: { label: "Button" },
    defaultStyles: {
      padding: "10px 20px",
      backgroundColor: "#4f46e5",
      color: "#ffffff",
      border: "none",
      borderRadius: "8px",
      fontSize: "16px",
      fontWeight: 600,
    },
  },
  link: {
    type: "link",
    label: "Link",
    category: "actions",
    canHaveChildren: false,
    propsSchema: z.strictObject({
      text: z.string().min(1).max(120),
      href: safeHrefSchema,
      newTab: z.boolean(),
    }),
    defaultProps: { text: "Link", href: "#", newTab: false },
    defaultStyles: { color: "#4f46e5", textDecoration: "underline" },
  },
  image: {
    type: "image",
    label: "Image",
    category: "media",
    canHaveChildren: false,
    propsSchema: z.strictObject({
      src: safeImageSrcSchema,
      // Empty alt is valid and marks the image as decorative.
      alt: shortText,
    }),
    defaultProps: { src: "/images/placeholder.svg", alt: "" },
    defaultStyles: { width: "100%", height: "auto", objectFit: "cover" },
  },
  icon: {
    type: "icon",
    label: "Icon",
    category: "media",
    canHaveChildren: false,
    propsSchema: z.strictObject({
      name: z.enum(ICON_NAMES),
      // Accessible name; omit for decorative icons.
      label: shortText.optional(),
    }),
    defaultProps: { name: "star" },
    defaultStyles: { width: "24px", height: "24px", color: "#4f46e5" },
  },
  card: {
    type: "card",
    label: "Card",
    category: "content",
    canHaveChildren: true,
    propsSchema: emptyProps,
    defaultProps: {},
    defaultStyles: {
      display: "flex",
      flexDirection: "column",
      gap: "12px",
      padding: "24px",
      border: "1px solid #e5e7eb",
      borderRadius: "12px",
      backgroundColor: "#ffffff",
    },
  },
  badge: {
    type: "badge",
    label: "Badge",
    category: "content",
    canHaveChildren: false,
    propsSchema: z.strictObject({ text: z.string().min(1).max(40) }),
    defaultProps: { text: "New" },
    defaultStyles: {
      display: "inline-block",
      padding: "2px 10px",
      borderRadius: "9999px",
      backgroundColor: "#eef2ff",
      color: "#4338ca",
      fontSize: "12px",
      fontWeight: 600,
    },
  },
  divider: {
    type: "divider",
    label: "Divider",
    category: "content",
    canHaveChildren: false,
    propsSchema: emptyProps,
    defaultProps: {},
    defaultStyles: {
      width: "100%",
      border: "none",
      borderTop: "1px solid #e5e7eb",
      margin: 0,
    },
  },
  input: {
    type: "input",
    label: "Input",
    category: "forms",
    canHaveChildren: false,
    propsSchema: z.strictObject({
      label,
      inputType: z.enum(INPUT_TYPES),
      placeholder: shortText.optional(),
      name: fieldName.optional(),
    }),
    defaultProps: { label: "Label", inputType: "text" },
    defaultStyles: {
      display: "flex",
      flexDirection: "column",
      gap: "6px",
      fontSize: "14px",
    },
  },
  textarea: {
    type: "textarea",
    label: "Textarea",
    category: "forms",
    canHaveChildren: false,
    propsSchema: z.strictObject({
      label,
      rows: z.number().int().min(1).max(20),
      placeholder: shortText.optional(),
      name: fieldName.optional(),
    }),
    defaultProps: { label: "Message", rows: 4 },
    defaultStyles: {
      display: "flex",
      flexDirection: "column",
      gap: "6px",
      fontSize: "14px",
    },
  },
  checkbox: {
    type: "checkbox",
    label: "Checkbox",
    category: "forms",
    canHaveChildren: false,
    propsSchema: z.strictObject({
      label,
      checked: z.boolean(),
      name: fieldName.optional(),
    }),
    defaultProps: { label: "Checkbox", checked: false },
    defaultStyles: {
      display: "flex",
      alignItems: "center",
      gap: "8px",
      fontSize: "14px",
    },
  },
  accordion: {
    type: "accordion",
    label: "Accordion",
    category: "content",
    canHaveChildren: true,
    propsSchema: z.strictObject({
      title: label,
      // Whether the panel starts expanded. Native <details>, so it works without script.
      open: z.boolean(),
    }),
    defaultProps: { title: "Accordion item", open: true },
    defaultStyles: {
      width: "100%",
      border: "1px solid #e5e7eb",
      borderRadius: "12px",
      backgroundColor: "#ffffff",
      overflow: "hidden",
    },
  },
  select: {
    type: "select",
    label: "Select",
    category: "forms",
    canHaveChildren: false,
    propsSchema: z.strictObject({
      label,
      options: z.array(z.string().min(1).max(80)).min(1).max(50),
      name: fieldName.optional(),
    }),
    defaultProps: { label: "Select", options: ["Option 1", "Option 2"] },
    defaultStyles: {
      display: "flex",
      flexDirection: "column",
      gap: "6px",
      fontSize: "14px",
    },
  },
};

export function isNodeType(value: string): value is NodeType {
  return Object.hasOwn(NODE_DEFINITIONS, value);
}
