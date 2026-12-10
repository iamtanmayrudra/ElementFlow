import { useCallback, useSyncExternalStore } from "react";

/**
 * Whether the desktop sidebar is collapsed to icons. The choice is kept in this
 * browser so it survives navigation and reloads. Storage can be unavailable
 * (private mode, blocked cookies), so an in-memory copy keeps the toggle
 * working for the rest of the session.
 */

export const SIDEBAR_COLLAPSED_KEY = "compoforge:sidebar-collapsed";
const CHANGED_EVENT = "compoforge:sidebar-changed";

let memory: boolean | null = null;

/** Only the exact value "true" collapses; anything else (including garbage) expands. */
export function parseCollapsed(raw: string | null): boolean {
  return raw === "true";
}

function read(): boolean {
  if (memory !== null) return memory;
  try {
    return parseCollapsed(window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY));
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SIDEBAR_COLLAPSED_KEY) {
      // Another tab changed it: drop our cached copy and re-read storage.
      memory = null;
      onChange();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGED_EVENT, onChange);
  };
}

/** The server and the first client render both see "expanded", so hydration matches. */
export function useSidebarCollapsed(): readonly [
  collapsed: boolean,
  setCollapsed: (next: boolean) => void,
] {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);

  const setCollapsed = useCallback((next: boolean) => {
    memory = next;
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
    } catch {
      // Keep the in-memory value; the preference just won't persist.
    }
    window.dispatchEvent(new Event(CHANGED_EVENT));
  }, []);

  return [collapsed, setCollapsed];
}
