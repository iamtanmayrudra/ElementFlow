"use client";

import { createContext, useContext } from "react";
import { useStore } from "zustand";
import type { EditorStore, EditorStoreApi } from "./editor.store";

/**
 * The store is created per editor instance (not a module singleton) so state
 * never leaks between documents or between server-rendered requests.
 */
const EditorStoreContext = createContext<EditorStoreApi | null>(null);

export const EditorStoreProvider = EditorStoreContext.Provider;

export function useEditorStoreApi(): EditorStoreApi {
  const store = useContext(EditorStoreContext);
  if (!store)
    throw new Error(
      "useEditorStore must be used within an EditorStoreProvider.",
    );
  return store;
}

/** Subscribe to a slice of the editor store. Selectors must return stable values. */
export function useEditorStore<T>(selector: (state: EditorStore) => T): T {
  return useStore(useEditorStoreApi(), selector);
}
