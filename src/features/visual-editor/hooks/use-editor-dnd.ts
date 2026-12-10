"use client";

import {
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragMoveEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  isContainer,
  resolveDrop,
  type DragPayload,
} from "@/core/editor/commands";
import { findNode } from "@/core/editor/tree-operations";
import { getDropPosition, hitTest } from "../canvas/hit-test";
import { useEditorStoreApi } from "../store/editor-store-context";
import type { ActiveDrag, DropIndicator } from "../store/editor.store";

/** Data attached to every draggable (palette item, layer row, canvas handle). */
export interface DragData {
  payload: DragPayload;
  label: string;
}

function isDragData(value: unknown): value is DragData {
  return (
    typeof value === "object" &&
    value !== null &&
    "payload" in value &&
    "label" in value
  );
}

// Dragging is pointer-only; keyboard users add and reorder nodes with the
// palette buttons and Alt+Arrow shortcuts. Suppress dnd-kit's default
// announcements, which would read out raw draggable ids.
export const SILENT_ANNOUNCEMENTS: Announcements = {
  onDragStart: () => undefined,
  onDragMove: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
};

function pointerPosition(
  event: DragMoveEvent | DragStartEvent,
): { x: number; y: number } | null {
  const origin = event.activatorEvent;
  if (!(origin instanceof MouseEvent)) return null; // PointerEvent extends MouseEvent.
  const delta = "delta" in event ? event.delta : { x: 0, y: 0 };
  return { x: origin.clientX + delta.x, y: origin.clientY + delta.y };
}

function sameIndicator(
  a: DropIndicator | null,
  b: DropIndicator | null,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.targetId === b.targetId &&
    a.position === b.position &&
    a.placement.parentId === b.placement.parentId &&
    a.placement.index === b.placement.index &&
    a.rect.left === b.rect.left &&
    a.rect.top === b.rect.top &&
    a.rect.width === b.rect.width &&
    a.rect.height === b.rect.height
  );
}

/**
 * Drag-and-drop behaviour for the editor. dnd-kit supplies pointer sensing and
 * the drag overlay; drop targets are resolved with geometry hit testing (see
 * canvas/hit-test.ts) and validated by the pure `resolveDrop` command.
 */
export function useEditorDnd() {
  const store = useEditorStoreApi();
  const sensors = useSensors(
    // A small activation distance keeps plain clicks working on draggable items.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const updateIndicator = (event: DragMoveEvent | DragStartEvent) => {
    const { activeDrag, history, setDropIndicator, dropIndicator } =
      store.getState();
    const pointer = pointerPosition(event);
    if (!activeDrag || !pointer) return;

    const hit = hitTest(pointer.x, pointer.y);
    const root = history.present.root;
    const target = hit ? findNode(root, hit.id) : null;

    let next: DropIndicator | null = null;
    if (hit && target) {
      const position = getDropPosition(hit, pointer.y, {
        isContainer: isContainer(target),
        isRoot: target.id === root.id,
      });
      const placement = resolveDrop(
        root,
        target.id,
        position,
        activeDrag.payload,
      );
      if (placement) {
        next = {
          targetId: target.id,
          position,
          placement,
          rect: {
            left: hit.rect.left,
            top: hit.rect.top,
            width: hit.rect.width,
            height: hit.rect.height,
          },
        };
      }
    }
    if (!sameIndicator(dropIndicator, next)) setDropIndicator(next);
  };

  return {
    sensors,
    onDragStart(event: DragStartEvent) {
      const data = event.active.data.current;
      if (!isDragData(data)) return;
      const drag: ActiveDrag = { payload: data.payload, label: data.label };
      const { setActiveDrag, hoverNode } = store.getState();
      hoverNode(null);
      setActiveDrag(drag);
    },
    onDragMove: updateIndicator,
    onDragEnd() {
      const {
        activeDrag,
        dropIndicator,
        insertNode,
        moveNode,
        setActiveDrag,
        setDropIndicator,
      } = store.getState();
      setActiveDrag(null);
      setDropIndicator(null);
      if (!activeDrag || !dropIndicator) return;

      if (activeDrag.payload.kind === "new") {
        insertNode(activeDrag.payload.type, dropIndicator.placement);
      } else {
        moveNode(activeDrag.payload.id, dropIndicator.placement);
      }
    },
    onDragCancel() {
      const { setActiveDrag, setDropIndicator } = store.getState();
      setActiveDrag(null);
      setDropIndicator(null);
    },
  };
}
