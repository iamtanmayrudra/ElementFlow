"use client";

import { useRef, type RefObject } from "react";
import { useDraggable } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import { findNode } from "@/core/editor/tree-operations";
import { NODE_DEFINITIONS } from "@/core/schema/node-types";
import { useNodeOutline } from "../canvas/use-node-outline";
import type { DragData } from "../hooks/use-editor-dnd";
import { useEditorStore } from "../store/editor-store-context";
import { selectDocument } from "../store/editor.store";
import { getNodeTitle } from "../utils/node-display";

type Props = { containerRef: RefObject<HTMLElement | null> };

/** Thin outline for the node under the pointer. */
export function HoverOutline({ containerRef }: Props) {
  const hoveredId = useEditorStore((s) => s.hoveredNodeId);
  const selectedId = useEditorStore((s) => s.selectedNodeId);
  const document = useEditorStore(selectDocument);
  const breakpoint = useEditorStore((s) => s.breakpoint);
  const outlineRef = useRef<HTMLDivElement>(null);

  useNodeOutline(
    hoveredId && hoveredId !== selectedId ? hoveredId : null,
    containerRef,
    outlineRef,
    `${document.updatedAt}:${breakpoint}`,
  );

  return (
    <div
      ref={outlineRef}
      aria-hidden="true"
      className="pointer-events-none absolute hidden rounded-[2px] outline-1 outline-primary/60"
    />
  );
}

/**
 * Outline around the selected node with a label chip. The chip's grip is the
 * drag handle for moving the node on the canvas.
 */
export function SelectionOverlay({ containerRef }: Props) {
  const selectedId = useEditorStore((s) => s.selectedNodeId);
  const document = useEditorStore(selectDocument);
  const breakpoint = useEditorStore((s) => s.breakpoint);
  const outlineRef = useRef<HTMLDivElement>(null);

  const node = selectedId ? findNode(document.root, selectedId) : null;
  const isRoot = node?.id === document.root.id;
  const title = node ? getNodeTitle(node) : "";
  const typeLabel = node ? NODE_DEFINITIONS[node.type].label : "";

  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: `move:${selectedId ?? "none"}`,
    disabled: !node || isRoot,
    data: {
      payload: { kind: "move", id: selectedId ?? "" },
      label: title,
    } satisfies DragData,
  });

  useNodeOutline(
    selectedId,
    containerRef,
    outlineRef,
    `${document.updatedAt}:${breakpoint}`,
  );

  return (
    <div
      ref={outlineRef}
      aria-hidden={node ? undefined : true}
      className="pointer-events-none absolute hidden rounded-[2px] outline-2 outline-primary"
    >
      {node ? (
        <div
          ref={setNodeRef}
          {...(isRoot ? {} : listeners)}
          className={
            "pointer-events-auto absolute -top-6 left-[-2px] flex h-6 items-center gap-1 whitespace-nowrap rounded-t-md bg-primary px-1.5 text-xs font-medium text-primary-foreground " +
            (isRoot ? "" : "cursor-grab touch-none ") +
            (isDragging ? "opacity-50" : "")
          }
          title={isRoot ? undefined : "Drag to move"}
        >
          {isRoot ? null : (
            <GripVertical className="size-3.5" aria-hidden="true" />
          )}
          <span>{title}</span>
          {title !== typeLabel ? (
            <span className="opacity-70">· {typeLabel}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
