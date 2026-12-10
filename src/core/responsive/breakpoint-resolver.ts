import {
  BREAKPOINTS,
  type Breakpoint,
  type OverrideBreakpoint,
} from "../schema/breakpoint";

/**
 * Layers that apply at `breakpoint`, base first. The cascade is desktop-first:
 * a tablet override also applies on mobile unless mobile overrides it, exactly
 * like stacked `max-width` media queries in exported CSS.
 *
 *   desktop → [desktop]
 *   tablet  → [desktop, tablet]
 *   mobile  → [desktop, tablet, mobile]
 */
export function getCascade(breakpoint: Breakpoint): Breakpoint[] {
  return BREAKPOINTS.slice(0, BREAKPOINTS.indexOf(breakpoint) + 1);
}

export function isOverrideBreakpoint(
  breakpoint: Breakpoint,
): breakpoint is OverrideBreakpoint {
  return breakpoint !== "desktop";
}
