"use client";

import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { ComponentRenderer } from "@/core/renderer/component-renderer";
import { hitTestSurface } from "../canvas/hit-test";
import {
  useEditorStore,
  useEditorStoreApi,
} from "../store/editor-store-context";
import { selectDocument } from "../store/editor.store";
import { AddAfterLayer } from "./add-after-layer";
import { HoverOutline, SelectionOverlay } from "./selection-overlay";

/**
 * A click on an accordion's title expands or collapses it in the preview.
 * This only changes the preview: the document keeps its "Open by default" value.
 */
function toggleAccordionTitle(
  event: ReactMouseEvent<HTMLDivElement>,
  nodeId: string | null,
) {
  if (!nodeId) return;
  const panel = event.currentTarget.querySelector<HTMLDetailsElement>(
    `details[data-node-id="${CSS.escape(nodeId)}"]`,
  );
  const title = panel?.querySelector("summary");
  if (!panel || !title) return;
  const box = title.getBoundingClientRect();
  if (event.clientY >= box.top && event.clientY <= box.bottom) {
    panel.open = !panel.open;
  }
}

/**
 * Interactive canvas. The rendered component stays inert (`pointer-events:
 * none`); clicks and hovers are mapped to nodes by geometry, which also keeps
 * links, buttons and form controls from doing anything while editing.
 */
export function EditorCanvas() {
  const store = useEditorStoreApi();
  const document = useEditorStore(selectDocument);
  const breakpoint = useEditorStore((s) => s.breakpoint);
  const hydrated = useEditorStore((s) => s.hydrated);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState<number | null>(null);

  const width = document.breakpoints[breakpoint];
  // Render the frame at its real breakpoint width and shrink it to fit, so
  // layout (wrapping, grids) matches what that device would actually show.
  const scale =
    available === null
      ? 1
      : Math.min(1, Math.floor((available / width) * 100) / 100);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const style = getComputedStyle(element);
      const padding =
        parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      // Scrollbar width is already excluded from clientWidth.
      setAvailable(Math.max(0, element.clientWidth - padding));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={scrollRef}
      data-testid="canvas-scroll"
      className="relative min-h-0 flex-1 overflow-auto bg-muted p-8"
      // Clicking the gray area around the frame clears the selection.
      onPointerDown={(event) => {
        if (event.target === event.currentTarget)
          store.getState().selectNode(null);
      }}
    >
      {scale < 1 ? (
        <p
          data-testid="canvas-scale"
          className="mx-auto mb-2 w-fit rounded-full bg-surface px-2.5 py-0.5 text-xs tabular-nums text-muted-foreground shadow-sm"
        >
          {width}px shown at {Math.round(scale * 100)}%
        </p>
      ) : null}
      <div
        data-testid="canvas-frame"
        data-dnd-surface="canvas"
        className="cf-canvas mx-auto min-h-48 select-none overflow-hidden rounded-lg bg-white text-[#111827] shadow-md ring-1 ring-black/5"
        style={{ width, zoom: scale === 1 ? undefined : scale }}
        onClick={(event) => {
          const hit = hitTestSurface("canvas", event.clientX, event.clientY);
          store.getState().selectNode(hit?.id ?? null);
          toggleAccordionTitle(event, hit?.id ?? null);
        }}
        onPointerMove={(event) => {
          if (store.getState().activeDrag) return;
          const hit = hitTestSurface("canvas", event.clientX, event.clientY);
          store.getState().hoverNode(hit?.id ?? null);
        }}
        onPointerLeave={() => store.getState().hoverNode(null)}
      >
        {hydrated ? (
          <div className="pointer-events-none">
            <div className="[&_*]:pointer-events-none">
              <ComponentRenderer document={document} breakpoint={breakpoint} />
            </div>
          </div>
        ) : (
          <div
            role="status"
            aria-label="Loading component"
            className="h-96 animate-pulse bg-muted"
          />
        )}
      </div>
      {hydrated ? (
        <>
          <HoverOutline containerRef={scrollRef} />
          <SelectionOverlay containerRef={scrollRef} />
          <AddAfterLayer containerRef={scrollRef} />
        </>
      ) : null}
    </div>
  );
}
