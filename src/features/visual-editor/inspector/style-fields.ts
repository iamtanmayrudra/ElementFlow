import type { NodeType } from "@/core/schema/node-types";
import type { StyleProperty } from "@/core/schema/style-properties";

export interface StyleFieldContext {
  type: NodeType;
  /** Effective `display` at the active breakpoint. */
  display: string | undefined;
}

export interface StyleFieldConfig {
  property: StyleProperty;
  label: string;
  kind: "text" | "select" | "color";
  options?: readonly string[];
  placeholder?: string;
  /** Hide the field unless this returns true. */
  when?: (context: StyleFieldContext) => boolean;
}

export interface StyleSectionConfig {
  id: string;
  title: string;
  defaultOpen: boolean;
  fields: readonly StyleFieldConfig[];
}

const isFlex = ({ display }: StyleFieldContext) =>
  display === "flex" || display === "inline-flex";
const isGrid = ({ display }: StyleFieldContext) =>
  display === "grid" || display === "inline-grid";

export const STYLE_SECTIONS: readonly StyleSectionConfig[] = [
  {
    id: "layout",
    title: "Layout",
    defaultOpen: true,
    fields: [
      {
        property: "display",
        label: "Display",
        kind: "select",
        options: ["block", "flex", "grid", "inline-block", "inline", "none"],
      },
      {
        property: "flexDirection",
        label: "Direction",
        kind: "select",
        options: ["row", "column", "row-reverse", "column-reverse"],
        when: isFlex,
      },
      {
        property: "flexWrap",
        label: "Wrap",
        kind: "select",
        options: ["nowrap", "wrap"],
        when: isFlex,
      },
      {
        property: "justifyContent",
        label: "Justify",
        kind: "select",
        options: [
          "flex-start",
          "center",
          "flex-end",
          "space-between",
          "space-around",
          "space-evenly",
        ],
        when: (c) => isFlex(c) || isGrid(c),
      },
      {
        property: "alignItems",
        label: "Align items",
        kind: "select",
        options: ["stretch", "flex-start", "center", "flex-end", "baseline"],
        when: (c) => isFlex(c) || isGrid(c),
      },
      {
        property: "gap",
        label: "Gap",
        kind: "text",
        placeholder: "16px",
        when: (c) => isFlex(c) || isGrid(c),
      },
      {
        property: "gridTemplateColumns",
        label: "Columns",
        kind: "text",
        placeholder: "repeat(3, 1fr)",
        when: isGrid,
      },
      { property: "width", label: "Width", kind: "text", placeholder: "auto" },
      {
        property: "height",
        label: "Height",
        kind: "text",
        placeholder: "auto",
      },
      {
        property: "maxWidth",
        label: "Max width",
        kind: "text",
        placeholder: "none",
      },
      {
        property: "minHeight",
        label: "Min height",
        kind: "text",
        placeholder: "0",
      },
      {
        property: "objectFit",
        label: "Object fit",
        kind: "select",
        options: ["cover", "contain", "fill", "none"],
        when: ({ type }) => type === "image",
      },
    ],
  },
  {
    id: "spacing",
    title: "Spacing",
    defaultOpen: true,
    fields: [
      {
        property: "margin",
        label: "Margin",
        kind: "text",
        placeholder: "0 auto",
      },
      {
        property: "padding",
        label: "Padding",
        kind: "text",
        placeholder: "16px 24px",
      },
    ],
  },
  {
    id: "typography",
    title: "Typography",
    defaultOpen: true,
    fields: [
      {
        property: "fontFamily",
        label: "Font family",
        kind: "text",
        placeholder: "inherit",
      },
      {
        property: "fontSize",
        label: "Font size",
        kind: "text",
        placeholder: "16px",
      },
      {
        property: "fontWeight",
        label: "Weight",
        kind: "select",
        options: ["400", "500", "600", "700"],
      },
      {
        property: "lineHeight",
        label: "Line height",
        kind: "text",
        placeholder: "1.5",
      },
      {
        property: "letterSpacing",
        label: "Letter spacing",
        kind: "text",
        placeholder: "0",
      },
      {
        property: "textAlign",
        label: "Align",
        kind: "select",
        options: ["left", "center", "right", "justify"],
      },
      {
        property: "textDecoration",
        label: "Decoration",
        kind: "select",
        options: ["none", "underline", "line-through"],
      },
    ],
  },
  {
    id: "colors",
    title: "Colors and background",
    defaultOpen: true,
    fields: [
      { property: "color", label: "Text color", kind: "color" },
      { property: "backgroundColor", label: "Background", kind: "color" },
      { property: "opacity", label: "Opacity", kind: "text", placeholder: "1" },
    ],
  },
  {
    id: "borders",
    title: "Borders and shadow",
    defaultOpen: false,
    fields: [
      {
        property: "border",
        label: "Border",
        kind: "text",
        placeholder: "1px solid #e5e7eb",
      },
      {
        property: "borderRadius",
        label: "Radius",
        kind: "text",
        placeholder: "8px",
      },
      {
        property: "boxShadow",
        label: "Shadow",
        kind: "text",
        placeholder: "0 1px 3px rgb(0 0 0 / 0.1)",
      },
    ],
  },
];

/** Properties whose numeric values are stored as numbers (unitless in CSS). */
export const UNITLESS_PROPERTIES: ReadonlySet<StyleProperty> = new Set([
  "fontWeight",
  "lineHeight",
  "opacity",
  "zIndex",
  "flexGrow",
  "flexShrink",
]);
