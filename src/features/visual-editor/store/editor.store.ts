import { createStore } from "zustand/vanilla";
import {
  applyNodeChange,
  clearBreakpointOverrides,
  resolveAfterPlacement,
  resolveInsertPlacement,
  resolveSiblingMove,
  setBreakpointWidth as applyBreakpointWidth,
  type DragPayload,
  type DropPosition,
  type NodeChange,
  type Placement,
} from "@/core/editor/commands";
import { applyPatch, type ResolvedPatch } from "@/core/ai/patch";
import {
  breakCoalescing,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
  type History,
} from "@/core/editor/history";
import { createNode } from "@/core/editor/node-factory";
import {
  TreeOperationError,
  duplicateNode as duplicateTreeNode,
  findNode,
  findParent,
  insertNode as insertTreeNode,
  moveNode as moveTreeNode,
  removeNode as removeTreeNode,
} from "@/core/editor/tree-operations";
import type { Breakpoint } from "@/core/schema/breakpoint";
import type { ComponentDocument } from "@/core/schema/component.schema";
import { NODE_DEFINITIONS, type NodeType } from "@/core/schema/node-types";
import {
  isElementAllowed,
  proElementLabels,
  proElementsAdded,
  type AccountPlan,
} from "@/core/schema/element-access";

/*
 * Editor state. Three concerns are kept apart on purpose:
 *   1. the document + its undo history  (persisted, undoable)
 *   2. editor session state: selection, hover, active breakpoint  (never saved)
 *   3. transient drag-and-drop feedback  (never saved)
 */

export type PersistenceStatus = "idle" | "saving" | "error";

export type ActionResult =
  { ok: true; nodeId?: string } | { ok: false; error: string };

export interface DropIndicator {
  targetId: string;
  position: DropPosition;
  placement: Placement;
  /** Viewport rectangle of the target, for drawing the indicator. */
  rect: { left: number; top: number; width: number; height: number };
}

export interface ActiveDrag {
  payload: DragPayload;
  label: string;
}

export interface EditorState {
  /** The unmodified document the editor was opened with (for "reset"). */
  initial: ComponentDocument;
  history: History<ComponentDocument>;
  /** Last document known to be persisted; differs from present when dirty. */
  saved: ComponentDocument;
  persistence: PersistenceStatus;
  /** False until stored data has been looked up on the client. */
  hydrated: boolean;
  /** Which elements this account may add (Pro elements need the Pro plan). */
  plan: AccountPlan;

  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  breakpoint: Breakpoint;

  activeDrag: ActiveDrag | null;
  dropIndicator: DropIndicator | null;
}

export interface EditorActions {
  selectNode(id: string | null): void;
  hoverNode(id: string | null): void;
  setBreakpoint(breakpoint: Breakpoint): void;
  /** Change a breakpoint's preview and CSS width (undoable). */
  setBreakpointWidth(breakpoint: Breakpoint, width: number): ActionResult;
  /** Remove all of a node's overrides at the active breakpoint. */
  clearOverrides(id: string): ActionResult;

  insertNode(type: NodeType, placement?: Placement): ActionResult;
  /** Add a new element of `type` directly after the element `anchorId`. */
  insertNodeAfter(anchorId: string, type: NodeType): ActionResult;
  updateNode(id: string, change: NodeChange): ActionResult;
  removeNode(id: string): ActionResult;
  duplicateNode(id: string): ActionResult;
  moveNode(id: string, placement: Placement): ActionResult;
  moveNodeBy(id: string, delta: -1 | 1): ActionResult;
  /** Apply a validated AI patch to the current document as one undoable step. */
  applyAiPatch(patch: ResolvedPatch): ActionResult;
  /** Discard all edits by committing the original document as a new step. */
  resetToInitial(): void;

  undo(): void;
  redo(): void;

  /** Apply a stored document (or none) after the client-side lookup. */
  hydrate(stored: ComponentDocument | null): void;
  markSaved(document: ComponentDocument): void;
  setPersistence(status: PersistenceStatus): void;

  setActiveDrag(drag: ActiveDrag | null): void;
  setDropIndicator(indicator: DropIndicator | null): void;
}

export type EditorStore = EditorState & EditorActions;

const FAILED = (error: string): ActionResult => ({ ok: false, error });

/** Refuses an edit that adds Pro elements to a free account. */
function refuseProElements(
  plan: AccountPlan,
  before: ComponentDocument["root"],
  after: ComponentDocument["root"],
): ActionResult | null {
  if (plan === "pro") return null;
  const added = proElementsAdded(before, after);
  if (added.length === 0) return null;
  return FAILED(`${proElementLabels(added)} ${added.length === 1 ? "needs" : "need"} the Pro plan.`);
}

function toError(error: unknown): ActionResult {
  if (error instanceof TreeOperationError) return FAILED(error.message);
  throw error; // Not an expected editing error: surface the bug.
}

/**
 * `initial` is what Reset returns to (the sample, or the document as first
 * created). `current` is the document to edit; it defaults to `initial`.
 * Passing `current` means the document came from the server, so it is ready.
 */
export function createEditorStore(
  initial: ComponentDocument,
  current?: ComponentDocument,
  options: { plan?: AccountPlan } = {},
) {
  const start = current ?? initial;
  return createStore<EditorStore>()((set, get) => {
    /** Record a new document version as an undo step. */
    const commit = (
      next: ComponentDocument,
      coalesceKey: string | null = null,
    ) => {
      const { history } = get();
      if (next === history.present) return;
      const stamped = { ...next, updatedAt: new Date().toISOString() };
      set({ history: pushHistory(history, stamped, coalesceKey) });
    };

    /** Drop a selection/hover pointing at a node that no longer exists. */
    const reconcile = () => {
      const { history, selectedNodeId, hoveredNodeId } = get();
      const root = history.present.root;
      set({
        selectedNodeId:
          selectedNodeId && findNode(root, selectedNodeId)
            ? selectedNodeId
            : null,
        hoveredNodeId:
          hoveredNodeId && findNode(root, hoveredNodeId) ? hoveredNodeId : null,
      });
    };

    return {
      initial,
      history: createHistory(start),
      saved: start,
      persistence: "idle",
      hydrated: current !== undefined,
      plan: options.plan ?? "free",
      selectedNodeId: null,
      hoveredNodeId: null,
      breakpoint: "desktop",
      activeDrag: null,
      dropIndicator: null,

      selectNode: (id) => {
        const { selectedNodeId, history } = get();
        if (id === selectedNodeId) return;
        // A new selection starts a new undo step for the next edit.
        set({ selectedNodeId: id, history: breakCoalescing(history) });
      },

      hoverNode: (id) => {
        if (get().hoveredNodeId !== id) set({ hoveredNodeId: id });
      },

      setBreakpoint: (breakpoint) =>
        set({ breakpoint, history: breakCoalescing(get().history) }),

      setBreakpointWidth: (breakpoint, width) => {
        const { history } = get();
        const result = applyBreakpointWidth(history.present, breakpoint, width);
        if (!result.ok) return FAILED(result.error);
        commit(result.value, `breakpoint-width:${breakpoint}`);
        return { ok: true };
      },

      clearOverrides: (id) => {
        const { history, breakpoint } = get();
        const result = clearBreakpointOverrides(
          history.present,
          id,
          breakpoint,
        );
        if (!result.ok) return FAILED(result.error);
        commit(result.value);
        set({ history: breakCoalescing(get().history) });
        return { ok: true, nodeId: id };
      },

      insertNodeAfter: (anchorId, type) => {
        const target = resolveAfterPlacement(get().history.present.root, anchorId);
        if (!target) return FAILED("This element cannot have siblings.");
        return get().insertNode(type, target);
      },

      insertNode: (type, placement) => {
        const { history, selectedNodeId } = get();
        const target =
          placement ??
          resolveInsertPlacement(history.present.root, selectedNodeId);
        if (!isElementAllowed(get().plan, type)) {
          return FAILED(`${NODE_DEFINITIONS[type].label} needs the Pro plan.`);
        }
        const node = createNode(type);
        try {
          const root = insertTreeNode(
            history.present.root,
            target.parentId,
            node,
            target.index,
          );
          const refusal = refuseProElements(get().plan, history.present.root, root);
          if (refusal) return refusal;
          commit({ ...history.present, root });
        } catch (error) {
          return toError(error);
        }
        set({
          selectedNodeId: node.id,
          history: breakCoalescing(get().history),
        });
        return { ok: true, nodeId: node.id };
      },

      updateNode: (id, change) => {
        const { history, breakpoint } = get();
        const result = applyNodeChange(history.present, id, change, breakpoint);
        if (!result.ok) return FAILED(result.error);

        // Typing into one field is one undo step, not one per keystroke.
        const fields = [
          ...Object.keys(change.props ?? {}).map((k) => `prop:${k}`),
          ...Object.keys(change.styles ?? {}).map(
            (k) => `style:${breakpoint}:${k}`,
          ),
          ...(change.name !== undefined ? ["name"] : []),
        ];
        const key = fields.length === 1 ? `${id}:${fields[0]}` : null;
        commit(result.value, key);
        return { ok: true, nodeId: id };
      },

      removeNode: (id) => {
        const { history } = get();
        const location = findParent(history.present.root, id);
        try {
          const root = removeTreeNode(history.present.root, id);
          commit({ ...history.present, root });
        } catch (error) {
          return toError(error);
        }
        set({
          selectedNodeId: location?.parent.id ?? null,
          history: breakCoalescing(get().history),
        });
        reconcile();
        return { ok: true };
      },

      duplicateNode: (id) => {
        const { history } = get();
        try {
          const { root, newId } = duplicateTreeNode(history.present.root, id);
          const refusal = refuseProElements(get().plan, history.present.root, root);
          if (refusal) return refusal;
          commit({ ...history.present, root });
          set({
            selectedNodeId: newId,
            history: breakCoalescing(get().history),
          });
          return { ok: true, nodeId: newId };
        } catch (error) {
          return toError(error);
        }
      },

      moveNode: (id, placement) => {
        const { history } = get();
        try {
          const root = moveTreeNode(
            history.present.root,
            id,
            placement.parentId,
            placement.index,
          );
          commit({ ...history.present, root });
        } catch (error) {
          return toError(error);
        }
        set({ history: breakCoalescing(get().history) });
        return { ok: true, nodeId: id };
      },

      moveNodeBy: (id, delta) => {
        const placement = resolveSiblingMove(
          get().history.present.root,
          id,
          delta,
        );
        if (!placement) return FAILED("Cannot move further in that direction.");
        return get().moveNode(id, placement);
      },

      applyAiPatch: (patch) => {
        const { history } = get();
        const result = applyPatch(history.present, patch);
        if (!result.ok) return FAILED(result.error);
        const refusal = refuseProElements(get().plan, history.present.root, result.value.root);
        if (refusal) return refusal;
        commit(result.value);
        set({ history: breakCoalescing(get().history) });
        reconcile();
        return { ok: true };
      },

      resetToInitial: () => {
        commit(get().initial);
        set({ selectedNodeId: null, history: breakCoalescing(get().history) });
      },

      undo: () => {
        set({ history: undoHistory(get().history) });
        reconcile();
      },

      redo: () => {
        set({ history: redoHistory(get().history) });
        reconcile();
      },

      hydrate: (stored) => {
        if (stored) {
          set({
            history: createHistory(stored),
            saved: stored,
            selectedNodeId: null,
            hoveredNodeId: null,
            hydrated: true,
          });
        } else {
          set({ hydrated: true });
        }
      },

      markSaved: (document) => set({ saved: document }),
      setPersistence: (persistence) => set({ persistence }),

      setActiveDrag: (activeDrag) => set({ activeDrag }),
      setDropIndicator: (dropIndicator) => set({ dropIndicator }),
    };
  });
}

export type EditorStoreApi = ReturnType<typeof createEditorStore>;

/** Document currently being edited. */
export const selectDocument = (state: EditorState) => state.history.present;

export const selectSelectedNode = (state: EditorState) =>
  state.selectedNodeId
    ? findNode(state.history.present.root, state.selectedNodeId)
    : null;

export const selectIsDirty = (state: EditorState) =>
  state.history.present !== state.saved;
