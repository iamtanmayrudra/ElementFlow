import type { DropPosition } from "@/core/editor/commands";

/*
 * Geometry-based hit testing. The canvas content is rendered with
 * `pointer-events: none` (so links and form controls stay inert), which means
 * `event.target` and `elementFromPoint` cannot identify nodes. Instead we
 * compare the pointer against each node element's bounding box.
 */

export const SURFACE_ATTRIBUTE = "data-dnd-surface";

export type Surface = "canvas" | "layers";

const SURFACE_SELECTORS: Record<
  Surface,
  { surface: string; item: string; idAttr: string }
> = {
  canvas: {
    surface: '[data-dnd-surface="canvas"]',
    item: "[data-node-id]",
    idAttr: "data-node-id",
  },
  layers: {
    surface: '[data-dnd-surface="layers"]',
    item: "[data-layer-id]",
    idAttr: "data-layer-id",
  },
};

export interface Hit {
  id: string;
  surface: Surface;
  rect: DOMRect;
}

function contains(rect: DOMRect, x: number, y: number): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

/** Deepest node under the pointer within one surface, or null. */
export function hitTestSurface(
  surface: Surface,
  x: number,
  y: number,
): Hit | null {
  const selectors = SURFACE_SELECTORS[surface];
  const root = document.querySelector<HTMLElement>(selectors.surface);
  if (!root) return null;

  // Outside the surface itself (e.g. over a panel header) is not a hit.
  if (!contains(root.getBoundingClientRect(), x, y)) return null;

  let found: Hit | null = null;
  // Document order lists parents before children, so the last match is deepest.
  for (const element of root.querySelectorAll<HTMLElement>(selectors.item)) {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    if (!contains(rect, x, y)) continue;
    const id = element.getAttribute(selectors.idAttr);
    if (id) found = { id, surface, rect };
  }
  return found;
}

/** Hit test the canvas first, then the layers panel. */
export function hitTest(x: number, y: number): Hit | null {
  return hitTestSurface("canvas", x, y) ?? hitTestSurface("layers", x, y);
}

/**
 * Which part of the target the pointer is over. Containers get a thin
 * "before"/"after" band at each edge and "inside" in the middle; leaves are
 * split in half. The root can only be dropped inside.
 */
export function getDropPosition(
  hit: Hit,
  y: number,
  options: { isContainer: boolean; isRoot: boolean },
): DropPosition {
  if (options.isRoot) return "inside";

  const { top, height } = hit.rect;
  if (!options.isContainer) {
    return y < top + height / 2 ? "before" : "after";
  }
  const band = Math.min(Math.max(height * 0.25, 6), 14);
  if (y < top + band) return "before";
  if (y > top + height - band) return "after";
  return "inside";
}
