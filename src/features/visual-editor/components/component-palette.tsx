"use client";

import { useDraggable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import {
  NODE_DEFINITIONS,
  NODE_TYPES,
  type NodeType,
} from "@/core/schema/node-types";
import type { DragData } from "../hooks/use-editor-dnd";
import { useEditorStore } from "../store/editor-store-context";
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  NODE_ICONS,
} from "../utils/node-display";

function PaletteItem({ type }: { type: NodeType }) {
  const definition = NODE_DEFINITIONS[type];
  const Icon = NODE_ICONS[type];
  const insertNode = useEditorStore((s) => s.insertNode);

  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: `new:${type}`,
    data: {
      payload: { kind: "new", type },
      label: definition.label,
    } satisfies DragData,
  });

  return (
    <button
      ref={setNodeRef}
      {...listeners}
      type="button"
      // Clicking (or pressing Enter) adds the element next to the selection;
      // dragging places it exactly. Keyboard users rely on the click path.
      onClick={() => insertNode(type)}
      className={cn(
        "flex cursor-pointer touch-none flex-col items-center gap-1.5 rounded-md border bg-surface px-2 py-3 text-xs font-medium text-surface-foreground transition-colors hover:border-primary hover:bg-primary-soft",
        isDragging && "opacity-40",
      )}
    >
      <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
      {definition.label}
      <span className="sr-only"> — click to add, or drag onto the canvas</span>
    </button>
  );
}

export function ComponentPalette() {
  return (
    <div className="space-y-5 p-3">
      <p className="text-xs text-muted-foreground">
        Click to add next to the selection, or drag onto the canvas or layers.
      </p>
      {CATEGORY_ORDER.map((category) => {
        const types = NODE_TYPES.filter(
          (type) => NODE_DEFINITIONS[type].category === category,
        );
        if (types.length === 0) return null;
        return (
          <section key={category} aria-label={CATEGORY_LABELS[category]}>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {CATEGORY_LABELS[category]}
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {types.map((type) => (
                <PaletteItem key={type} type={type} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
