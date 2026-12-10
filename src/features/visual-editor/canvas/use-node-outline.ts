"use client";

import { useLayoutEffect, type RefObject } from "react";

/**
 * Keep an absolutely positioned outline aligned with a node's element inside a
 * scroll container. Positions are written straight to the DOM (no React state)
 * so tracking layout changes never triggers extra renders.
 *
 * `layoutKey` should change whenever the rendered content may have changed
 * (document edits, breakpoint switches).
 */
export function useNodeOutline(
  nodeId: string | null,
  containerRef: RefObject<HTMLElement | null>,
  outlineRef: RefObject<HTMLElement | null>,
  layoutKey: unknown,
): void {
  useLayoutEffect(() => {
    const container = containerRef.current;
    const outline = outlineRef.current;
    if (!container || !outline) return;

    const update = () => {
      const element = nodeId
        ? container.querySelector<HTMLElement>(
            `[data-node-id="${CSS.escape(nodeId)}"]`,
          )
        : null;
      if (!element) {
        outline.style.display = "none";
        return;
      }
      const base = container.getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      outline.style.display = "block";
      outline.style.left = `${rect.left - base.left + container.scrollLeft}px`;
      outline.style.top = `${rect.top - base.top + container.scrollTop}px`;
      outline.style.width = `${rect.width}px`;
      outline.style.height = `${rect.height}px`;
    };

    update();

    const observer = new ResizeObserver(update);
    observer.observe(container);
    for (const child of Array.from(container.children)) observer.observe(child);
    const element = nodeId
      ? container.querySelector<HTMLElement>(
          `[data-node-id="${CSS.escape(nodeId)}"]`,
        )
      : null;
    if (element) observer.observe(element);

    window.addEventListener("resize", update);
    // Images finishing loading shift layout without resizing the container.
    container.addEventListener("load", update, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      container.removeEventListener("load", update, true);
    };
  }, [nodeId, containerRef, outlineRef, layoutKey]);
}
