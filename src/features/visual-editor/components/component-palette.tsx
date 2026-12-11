"use client";

import { useDraggable } from "@dnd-kit/core";
import Link from "next/link";
import { Lock } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  NODE_DEFINITIONS,
  NODE_TYPES,
  type NodeType,
} from "@/core/schema/node-types";
import {
  FREE_ELEMENT_TYPES,
  isElementAllowed,
  PRO_ELEMENT_TYPES,
} from "@/core/schema/element-access";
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
  const plan = useEditorStore((s) => s.plan);
  const toast = useToast();
  const locked = !isElementAllowed(plan, type);

  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: `new:${type}`,
    disabled: locked,
    data: {
      payload: { kind: "new", type },
      label: definition.label,
    } satisfies DragData,
  });

  return (
    <button
      ref={setNodeRef}
      {...(locked ? {} : listeners)}
      type="button"
      aria-disabled={locked || undefined}
      // Clicking (or pressing Enter) adds the element next to the selection;
      // dragging places it exactly. Keyboard users rely on the click path.
      onClick={() => {
        if (locked) {
          toast.info(`${definition.label} needs the Pro plan.`);
          return;
        }
        const result = insertNode(type);
        if (!result.ok) toast.error(result.error);
      }}
      className={cn(
        "relative flex cursor-pointer touch-none flex-col items-center gap-1.5 rounded-md border bg-surface px-2 py-3 text-xs font-medium text-surface-foreground transition-colors hover:border-primary hover:bg-primary-soft",
        locked && "text-muted-foreground opacity-70",
        isDragging && "opacity-40",
      )}
    >
      {locked ? (
        <span className="absolute right-1 top-1 rounded-full bg-primary-soft px-1.5 py-px text-[10px] font-semibold text-primary">
          Pro
        </span>
      ) : null}
      {locked ? (
        <Lock className="size-4 text-muted-foreground" aria-hidden="true" />
      ) : (
        <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
      )}
      {definition.label}
      <span className="sr-only">
        {locked
          ? " — needs the Pro plan"
          : " — click to add, or drag onto the canvas"}
      </span>
    </button>
  );
}

export function ComponentPalette() {
  const plan = useEditorStore((s) => s.plan);
  return (
    <div className="space-y-5 p-3">
      {plan === "free" ? (
        <div
          role="note"
          className="rounded-md bg-primary-soft px-2.5 py-2 text-xs text-primary"
        >
          Free plan: {FREE_ELEMENT_TYPES.length} basic elements. {PRO_ELEMENT_TYPES.length} more
          need Pro.{" "}
          <Link href="/plan" className="font-medium underline underline-offset-2">
            See the Plan page
          </Link>
        </div>
      ) : null}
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
