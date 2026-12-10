export type ToastTone = "success" | "error" | "info";

export interface ToastAction {
  label: string;
  onAction: () => void;
}

export interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
  action?: ToastAction;
}

/** Oldest toasts are dropped first so the stack never covers the page. */
export const MAX_TOASTS = 3;

export type ToastEvent =
  | { type: "add"; toast: ToastItem }
  | { type: "dismiss"; id: string };

export function toastReducer(
  state: readonly ToastItem[],
  event: ToastEvent,
): ToastItem[] {
  if (event.type === "dismiss") {
    return state.filter((toast) => toast.id !== event.id);
  }
  return [...state, event.toast].slice(-MAX_TOASTS);
}

/** How long a toast stays visible. Errors stay longer so they can be read. */
export function toastDuration(tone: ToastTone, hasAction: boolean): number {
  if (hasAction) return 8000;
  return tone === "error" ? 6000 : 4000;
}
