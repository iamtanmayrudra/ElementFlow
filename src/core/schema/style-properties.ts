import { z } from "zod";

/**
 * CSS properties a node may set, in camelCase (React/CSSOM naming). An
 * allowlist keeps stored documents portable across generators and prevents
 * arbitrary CSS from entering the pipeline.
 */
export const STYLE_PROPERTIES = [
  // Layout
  "display",
  "position",
  "top",
  "right",
  "bottom",
  "left",
  "zIndex",
  "overflow",
  "flexDirection",
  "flexWrap",
  "justifyContent",
  "alignItems",
  "alignContent",
  "alignSelf",
  "flex",
  "flexGrow",
  "flexShrink",
  "flexBasis",
  "gap",
  "rowGap",
  "columnGap",
  "gridTemplateColumns",
  "gridTemplateRows",
  "gridColumn",
  "gridRow",
  // Sizing
  "width",
  "minWidth",
  "maxWidth",
  "height",
  "minHeight",
  "maxHeight",
  "aspectRatio",
  "objectFit",
  // Spacing
  "margin",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "padding",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  // Typography
  "fontFamily",
  "fontSize",
  "fontWeight",
  "fontStyle",
  "lineHeight",
  "letterSpacing",
  "textAlign",
  "textDecoration",
  "textTransform",
  "whiteSpace",
  // Colour and background
  "color",
  "backgroundColor",
  "opacity",
  // Borders and effects
  "border",
  "borderTop",
  "borderRight",
  "borderBottom",
  "borderLeft",
  "borderWidth",
  "borderStyle",
  "borderColor",
  "borderRadius",
  "boxShadow",
] as const;

export type StyleProperty = (typeof STYLE_PROPERTIES)[number];

export type StyleValue = string | number;

/** Properties whose numeric values are written without a `px` unit. */
export const UNITLESS_STYLE_PROPERTIES: ReadonlySet<StyleProperty> = new Set([
  "zIndex",
  "flex",
  "flexGrow",
  "flexShrink",
  "aspectRatio",
  "fontWeight",
  "lineHeight",
  "opacity",
]);
export type StyleMap = Partial<Record<StyleProperty, StyleValue>>;

// Characters/sequences that could break out of a declaration or load
// external resources. Values are interpolated into generated CSS, so be strict.
const UNSAFE_VALUE =
  /[;{}<>\\]|url\s*\(|expression\s*\(|javascript:|@import|\/\*/i;

export function isSafeStyleValue(value: StyleValue): boolean {
  if (typeof value === "number") return Number.isFinite(value);
  return value.length > 0 && value.length <= 200 && !UNSAFE_VALUE.test(value);
}

export const styleValueSchema = z
  .union([z.string(), z.number()])
  .refine(isSafeStyleValue, "Unsafe or invalid style value.");

export const stylePropertySchema = z.enum(STYLE_PROPERTIES);

export const styleMapSchema = z.partialRecord(
  stylePropertySchema,
  styleValueSchema,
);
