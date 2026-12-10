"use client";

import { useEffect } from "react";
import type { DocumentStorage } from "@/services/storage/document-storage";
import { useEditorStoreApi } from "../store/editor-store-context";

const AUTOSAVE_DELAY_MS = 600;

/**
 * Autosave edits (debounced) through `storage`. The document is already loaded
 * on the server, so nothing is read here.
 */
export function useEditorPersistence(storage: DocumentStorage): void {
  const store = useEditorStoreApi();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const flush = () => {
      clearTimeout(timer);
      timer = undefined;
      const { hydrated, history, saved, markSaved, setPersistence } =
        store.getState();
      if (!hydrated || history.present === saved) return;

      const snapshot = history.present;
      setPersistence("saving");
      // The save starts synchronously, so it also works inside `pagehide`.
      storage.save(snapshot).then(
        () => {
          markSaved(snapshot);
          // Edits made while saving leave the store dirty and are saved next.
          setPersistence("idle");
        },
        () => setPersistence("error"),
      );
    };

    const unsubscribe = store.subscribe((state, previous) => {
      if (!state.hydrated || state.history.present === previous.history.present)
        return;
      clearTimeout(timer);
      timer = setTimeout(flush, AUTOSAVE_DELAY_MS);
    });

    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      unsubscribe();
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      flush(); // Leaving the editor must not lose the last edits.
    };
  }, [store, storage]);
}
