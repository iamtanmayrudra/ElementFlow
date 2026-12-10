/**
 * Snapshot-based undo/redo. Snapshots are immutable documents that share
 * structure (see tree-operations.ts), so keeping many of them is cheap.
 */
export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** Key of the last coalescable change; null when the next change starts a new step. */
  coalesceKey: string | null;
}

export const HISTORY_LIMIT = 100;

export function createHistory<T>(present: T): History<T> {
  return { past: [], present, future: [], coalesceKey: null };
}

/**
 * Record `next` as the new present. Consecutive changes sharing a
 * `coalesceKey` (e.g. typing in one field) collapse into a single undo step.
 */
export function pushHistory<T>(
  history: History<T>,
  next: T,
  coalesceKey: string | null = null,
): History<T> {
  if (next === history.present) return history;

  if (coalesceKey !== null && coalesceKey === history.coalesceKey) {
    return { ...history, present: next, future: [] };
  }

  return {
    past: [...history.past, history.present].slice(-HISTORY_LIMIT),
    present: next,
    future: [],
    coalesceKey,
  };
}

export function canUndo<T>(history: History<T>): boolean {
  return history.past.length > 0;
}

export function canRedo<T>(history: History<T>): boolean {
  return history.future.length > 0;
}

export function undoHistory<T>(history: History<T>): History<T> {
  if (!canUndo(history)) return history;
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1],
    future: [history.present, ...history.future],
    coalesceKey: null,
  };
}

export function redoHistory<T>(history: History<T>): History<T> {
  if (!canRedo(history)) return history;
  return {
    past: [...history.past, history.present],
    present: history.future[0],
    future: history.future.slice(1),
    coalesceKey: null,
  };
}

/** Make the next change start a fresh undo step (e.g. after selection changes). */
export function breakCoalescing<T>(history: History<T>): History<T> {
  return history.coalesceKey === null
    ? history
    : { ...history, coalesceKey: null };
}
