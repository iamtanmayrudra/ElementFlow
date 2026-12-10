"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Code2,
  Check,
  CircleAlert,
  Loader2,
  Monitor,
  Redo2,
  RotateCcw,
  Smartphone,
  Tablet,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BREAKPOINT_WIDTH_LIMITS } from "@/core/editor/commands";
import {
  BREAKPOINTS,
  BREAKPOINT_LABELS,
  type Breakpoint,
} from "@/core/schema/breakpoint";
import { cn } from "@/lib/utils";
import { useEditorStore } from "../store/editor-store-context";
import { selectIsDirty } from "../store/editor.store";

const BREAKPOINT_ICONS: Record<Breakpoint, LucideIcon> = {
  desktop: Monitor,
  tablet: Tablet,
  mobile: Smartphone,
};

function SaveStatus() {
  const dirty = useEditorStore(selectIsDirty);
  const persistence = useEditorStore((s) => s.persistence);
  const hydrated = useEditorStore((s) => s.hydrated);

  let label: string;
  let Icon: LucideIcon;
  let tone = "text-muted-foreground";
  if (persistence === "error") {
    label = "Save failed";
    Icon = CircleAlert;
    tone = "text-destructive";
  } else if (persistence === "saving") {
    label = "Saving…";
    Icon = Loader2;
  } else if (dirty) {
    label = "Unsaved changes";
    Icon = Loader2;
  } else {
    label = hydrated ? "Saved" : "Loading…";
    Icon = Check;
  }

  return (
    <p
      role="status"
      aria-live="polite"
      className={cn("flex items-center gap-1.5 text-xs", tone)}
    >
      <Icon
        className={cn("size-3.5", persistence === "saving" && "animate-spin")}
        aria-hidden="true"
      />
      {label}
    </p>
  );
}

/**
 * Edits the active breakpoint's width. Widths drive both the preview frame
 * and the `max-width` media queries in generated CSS. A draft exists only
 * while the field is being edited; otherwise the stored width is shown.
 */
function BreakpointWidthInput({
  breakpoint,
  width,
}: {
  breakpoint: Breakpoint;
  width: number;
}) {
  const setBreakpointWidth = useEditorStore((s) => s.setBreakpointWidth);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { min, max } = BREAKPOINT_WIDTH_LIMITS[breakpoint];
  const label = `${BREAKPOINT_LABELS[breakpoint]} width in pixels`;

  const apply = (raw: string) => {
    setDraft(raw);
    const result = setBreakpointWidth(
      breakpoint,
      raw.trim() === "" ? Number.NaN : Number(raw),
    );
    setError(result.ok ? null : result.error);
  };

  return (
    <div className="relative flex items-center">
      <Input
        type="text"
        inputMode="numeric"
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "breakpoint-width-error" : undefined}
        title={`${label} (${min}–${max})`}
        value={draft ?? String(width)}
        onChange={(event) => apply(event.target.value)}
        onBlur={() => {
          setDraft(null);
          setError(null);
        }}
        className="h-8 w-[4.5rem] px-2 text-right text-xs tabular-nums"
      />
      <span className="ml-1 text-xs text-muted-foreground" aria-hidden="true">
        px
      </span>
      {error ? (
        <p
          id="breakpoint-width-error"
          role="alert"
          className="absolute left-0 top-full z-20 mt-1 w-56 rounded-md border bg-surface p-2 text-xs text-destructive shadow-md"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ResetButton() {
  const resetToInitial = useEditorStore((s) => s.resetToInitial);
  const [confirming, setConfirming] = useState(false);

  return (
    <Button
      variant={confirming ? "destructive" : "ghost"}
      size="sm"
      onClick={() => {
        if (confirming) resetToInitial();
        setConfirming(!confirming);
      }}
      onBlur={() => setConfirming(false)}
      title="Discard your edits and restore the original sample (can be undone)"
    >
      <RotateCcw aria-hidden="true" />
      {confirming ? "Click to confirm" : "Reset"}
    </Button>
  );
}

export function EditorToolbar() {
  const name = useEditorStore((s) => s.history.present.name);
  const componentId = useEditorStore((s) => s.history.present.id);
  const breakpoint = useEditorStore((s) => s.breakpoint);
  const setBreakpoint = useEditorStore((s) => s.setBreakpoint);
  const canUndo = useEditorStore((s) => s.history.past.length > 0);
  const canRedo = useEditorStore((s) => s.history.future.length > 0);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const width = useEditorStore(
    (s) => s.history.present.breakpoints[s.breakpoint],
  );

  return (
    <header className="grid h-14 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-4 border-b bg-surface px-4">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          href="/components"
          className="inline-flex items-center gap-1 rounded-sm text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Components
        </Link>
        <h1 className="truncate text-sm font-semibold">{name}</h1>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex gap-0.5" role="group" aria-label="History">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            disabled={!canUndo}
            onClick={undo}
          >
            <Undo2 />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
            disabled={!canRedo}
            onClick={redo}
          >
            <Redo2 />
          </Button>
        </div>
        <div
          role="group"
          aria-label="Preview breakpoint"
          className="flex gap-1"
        >
          {BREAKPOINTS.map((bp) => {
            const Icon = BREAKPOINT_ICONS[bp];
            const active = bp === breakpoint;
            return (
              <button
                key={bp}
                type="button"
                aria-pressed={active}
                onClick={() => setBreakpoint(bp)}
                className={cn(
                  "inline-flex h-8 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary-soft text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {BREAKPOINT_LABELS[bp]}
              </button>
            );
          })}
        </div>
        <BreakpointWidthInput
          key={breakpoint}
          breakpoint={breakpoint}
          width={width}
        />
      </div>

      <div className="flex items-center justify-end gap-3">
        <SaveStatus />
        <Link
          href={`/editor/${componentId}/history`}
          className="inline-flex h-8 items-center rounded-md px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          Versions
        </Link>
        <Link
          href={`/editor/${componentId}/export`}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-input px-3 text-sm font-medium hover:bg-muted"
        >
          <Code2 className="size-4" aria-hidden="true" />
          Export
        </Link>
        <ResetButton />
      </div>
    </header>
  );
}
