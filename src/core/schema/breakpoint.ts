export const BREAKPOINTS = ["desktop", "tablet", "mobile"] as const;
export type Breakpoint = (typeof BREAKPOINTS)[number];

/**
 * Desktop is the base style layer, so only narrower breakpoints can carry
 * overrides (desktop-first cascade, matching `max-width` media queries).
 */
export const OVERRIDE_BREAKPOINTS = ["tablet", "mobile"] as const;
export type OverrideBreakpoint = (typeof OVERRIDE_BREAKPOINTS)[number];

/** Preview widths in px. Not universal CSS breakpoints; configurable per document. */
export const DEFAULT_BREAKPOINT_WIDTHS: Readonly<Record<Breakpoint, number>> = {
  desktop: 1440,
  tablet: 768,
  mobile: 375,
};

export const BREAKPOINT_LABELS: Readonly<Record<Breakpoint, string>> = {
  desktop: "Desktop",
  tablet: "Tablet",
  mobile: "Mobile",
};
