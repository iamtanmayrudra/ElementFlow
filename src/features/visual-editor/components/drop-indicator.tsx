"use client";

import { useEditorStore } from "../store/editor-store-context";

/**
 * Feedback for where a drag would land: a line before/after the target, or a
 * tinted box when dropping inside a container. Drawn in viewport coordinates.
 */
export function DropIndicatorOverlay() {
  const indicator = useEditorStore((s) => s.dropIndicator);
  if (!indicator) return null;

  const { rect, position } = indicator;

  if (position === "inside") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed z-50 rounded-[2px] bg-primary/10 outline-2 outline-primary"
        style={{
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        }}
      />
    );
  }

  const y = position === "before" ? rect.top : rect.top + rect.height;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-50 h-0.5 rounded-full bg-primary shadow-[0_0_0_2px_rgb(255_255_255/0.6)]"
      style={{ left: rect.left, top: y - 1, width: rect.width }}
    />
  );
}
