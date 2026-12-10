import { BREAKPOINTS, type Breakpoint } from "../schema/breakpoint";
import type { NodeStyles } from "../schema/node.schema";
import type { StyleMap } from "../schema/style-properties";
import { getCascade, isOverrideBreakpoint } from "./breakpoint-resolver";

/** Flatten base + applicable overrides into one style map for `breakpoint`. */
export function mergeResponsiveStyles(
  styles: NodeStyles,
  breakpoint: Breakpoint,
): StyleMap {
  const merged: StyleMap = { ...styles.base };
  for (const layer of getCascade(breakpoint)) {
    if (!isOverrideBreakpoint(layer)) continue;
    Object.assign(merged, styles.responsive?.[layer]);
  }
  return merged;
}

/** Number of style declarations a node overrides at `breakpoint` (0 for desktop). */
export function countOverrides(
  styles: NodeStyles,
  breakpoint: Breakpoint,
): number {
  if (!isOverrideBreakpoint(breakpoint)) return 0;
  return Object.keys(styles.responsive?.[breakpoint] ?? {}).length;
}

/** Breakpoints at which a node carries at least one override. */
export function overriddenBreakpoints(styles: NodeStyles): Breakpoint[] {
  return BREAKPOINTS.filter((bp) => countOverrides(styles, bp) > 0);
}
