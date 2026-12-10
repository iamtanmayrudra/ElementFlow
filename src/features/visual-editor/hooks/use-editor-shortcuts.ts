"use client";

import { useEffect } from "react";
import { useEditorStoreApi } from "../store/editor-store-context";

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable
  );
}

/**
 * Editor keyboard shortcuts. They are ignored while typing in a form field so
 * the browser's own text undo/redo and Delete behaviour keep working there.
 */
export function useEditorShortcuts(): void {
  const store = useEditorStoreApi();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isEditable(event.target)) return;

      const state = store.getState();
      const selected = state.selectedNodeId;
      const isRoot = selected === state.history.present.root.id;
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (mod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) state.redo();
        else state.undo();
      } else if (mod && key === "y") {
        event.preventDefault();
        state.redo();
      } else if (mod && key === "d") {
        event.preventDefault(); // Also suppresses the browser's bookmark shortcut.
        if (selected && !isRoot) state.duplicateNode(selected);
      } else if (
        !mod &&
        !event.altKey &&
        (key === "delete" || key === "backspace")
      ) {
        if (selected && !isRoot) {
          event.preventDefault();
          state.removeNode(selected);
        }
      } else if (!mod && !event.altKey && key === "escape") {
        state.selectNode(null);
      } else if (
        event.altKey &&
        !mod &&
        (key === "arrowup" || key === "arrowdown")
      ) {
        if (selected && !isRoot) {
          event.preventDefault();
          state.moveNodeBy(selected, key === "arrowup" ? -1 : 1);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [store]);
}
