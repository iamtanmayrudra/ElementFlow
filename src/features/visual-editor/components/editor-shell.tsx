"use client";

import { useState } from "react";
import Link from "next/link";
import { DndContext, DragOverlay } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { ComponentDocument } from "@/core/schema/component.schema";
import type { AccountPlan } from "@/core/schema/element-access";
import { componentStorage } from "@/features/component-library/services/document-api";
import { useEditorDnd, SILENT_ANNOUNCEMENTS } from "../hooks/use-editor-dnd";
import { useEditorPersistence } from "../hooks/use-editor-persistence";
import { useEditorShortcuts } from "../hooks/use-editor-shortcuts";
import {
  EditorStoreProvider,
  useEditorStore,
} from "../store/editor-store-context";
import { createEditorStore } from "../store/editor.store";
import { ComponentSidebar } from "./component-sidebar";
import { DropIndicatorOverlay } from "./drop-indicator";
import { EditorCanvas } from "./editor-canvas";
import { EditorToolbar } from "./editor-toolbar";
import { PropertiesPanel } from "./properties-panel";
import { ResponsiveCssPanel } from "./responsive-css-panel";

function DragPreview() {
  const drag = useEditorStore((s) => s.activeDrag);
  if (!drag) return null;
  return (
    <div className="pointer-events-none flex w-fit items-center gap-1.5 rounded-md bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground shadow-lg">
      <GripVertical className="size-3.5" aria-hidden="true" />
      {drag.label}
    </div>
  );
}

function EditorWorkspace() {
  useEditorPersistence(componentStorage);
  useEditorShortcuts();
  const dnd = useEditorDnd();

  return (
    <>
      {/* The editor is a three-panel desktop tool; smaller screens get a notice. */}
      <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center lg:hidden">
        <h1 className="text-xl font-semibold">
          Open the editor on a larger screen
        </h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          The visual editor needs a window at least 1024px wide.
        </p>
        <Link
          href="/components"
          className={buttonVariants({ variant: "secondary" })}
        >
          Back to components
        </Link>
      </div>

      <DndContext
        id="compoforge-editor"
        sensors={dnd.sensors}
        accessibility={{ announcements: SILENT_ANNOUNCEMENTS }}
        onDragStart={dnd.onDragStart}
        onDragMove={dnd.onDragMove}
        onDragEnd={dnd.onDragEnd}
        onDragCancel={dnd.onDragCancel}
      >
        <div className="hidden h-full flex-col lg:flex">
          <EditorToolbar />
          <div className="flex min-h-0 flex-1">
            <ComponentSidebar />
            <main className="flex min-w-0 flex-1 flex-col" aria-label="Canvas">
              <EditorCanvas />
              <ResponsiveCssPanel />
            </main>
            <PropertiesPanel />
          </div>
        </div>
        <DropIndicatorOverlay />
        <DragOverlay dropAnimation={null}>
          <DragPreview />
        </DragOverlay>
      </DndContext>
    </>
  );
}

/**
 * Entry point of the visual editor. Owns a per-instance store so editing state
 * never leaks between documents.
 */
export function EditorShell({
  originalDocument,
  currentDocument,
  plan,
}: {
  /** The built-in sample, or the document as first created. Reset returns here. */
  originalDocument: ComponentDocument;
  /** The document to edit: the user's saved copy, or the same as the original. */
  currentDocument: ComponentDocument;
  /** The account plan: decides which elements can be added. */
  plan: AccountPlan;
}) {
  const [store] = useState(() =>
    createEditorStore(originalDocument, currentDocument, { plan }),
  );

  return (
    <EditorStoreProvider value={store}>
      <EditorWorkspace />
    </EditorStoreProvider>
  );
}
