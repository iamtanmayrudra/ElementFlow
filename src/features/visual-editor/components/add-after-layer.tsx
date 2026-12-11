"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { Lock, Plus } from "lucide-react";
import { isElementAllowed } from "@/core/schema/element-access";
import { findNode } from "@/core/editor/tree-operations";
import {
  NODE_DEFINITIONS,
  NODE_TYPES,
  type NodeType,
} from "@/core/schema/node-types";
import {
  useEditorStore,
  useEditorStoreApi,
} from "../store/editor-store-context";
import { selectDocument } from "../store/editor.store";
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  NODE_ICONS,
  getNodeTitle,
} from "../utils/node-display";

type Mode = "after" | "inside";

interface OpenMenu {
  mode: Mode;
  nodeId: string;
  /** Where the menu's anchor point sits, in the scroll container's coordinates. */
  left: number;
  top: number;
}

/** Grouped list of element types, shown when a control is opened. */
function ElementMenu({
  label,
  left,
  top,
  onPick,
  menuRef,
}: {
  label: string;
  left: number;
  top: number;
  onPick: (type: NodeType) => void;
  menuRef: RefObject<HTMLDivElement | null>;
}) {
  const plan = useEditorStore((s) => s.plan);
  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={label}
      data-testid="add-element-menu"
      className="absolute z-30 max-h-80 w-56 -translate-x-1/2 overflow-y-auto rounded-lg border bg-surface p-1.5 text-surface-foreground shadow-lg"
      style={{ left, top: top + 16 }}
    >
      {CATEGORY_ORDER.map((category) => {
        const types = NODE_TYPES.filter(
          (type) => NODE_DEFINITIONS[type].category === category,
        );
        return (
          <div key={category} role="none">
            <p
              role="presentation"
              className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              {CATEGORY_LABELS[category]}
            </p>
            {types.map((type) => {
              const Icon = NODE_ICONS[type];
              const locked = !isElementAllowed(plan, type);
              return (
                <button
                  key={type}
                  type="button"
                  role="menuitem"
                  aria-disabled={locked || undefined}
                  onClick={() => {
                    if (!locked) onPick(type);
                  }}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors focus:outline-none ${locked ? "cursor-not-allowed text-muted-foreground" : "hover:bg-primary-soft focus:bg-primary-soft"}`}
                >
                  <Icon
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  {NODE_DEFINITIONS[type].label}
                  {locked ? (
                    <Lock className="ml-auto size-3.5" aria-label="Needs the Pro plan" />
                  ) : null}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Canvas controls for the selected element:
 * - a plus under it, which adds an element right after it (not for the page root);
 * - for a container (section, container, flex, grid, card, ...), an "Add inside"
 *   button, which adds an element as the container's last child.
 * Clicking either opens the element menu.
 */
export function AddAfterLayer({
  containerRef,
}: {
  containerRef: RefObject<HTMLElement | null>;
}) {
  const store = useEditorStoreApi();
  const document = useEditorStore(selectDocument);
  const breakpoint = useEditorStore((s) => s.breakpoint);
  const selectedId = useEditorStore((s) => s.selectedNodeId);
  const [openMenu, setOpenMenu] = useState<OpenMenu | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const afterRef = useRef<HTMLButtonElement>(null);
  const insideRef = useRef<HTMLButtonElement>(null);

  const selected = selectedId ? findNode(document.root, selectedId) : null;
  // The root has no siblings, so only the inside control applies to it.
  const afterId = selected && selected !== document.root ? selected.id : null;
  const insideId =
    selected && NODE_DEFINITIONS[selected.type].canHaveChildren ? selected.id : null;

  // The menu belongs to the selection: moving the selection closes it.
  const menu = openMenu && openMenu.nodeId === selectedId ? openMenu : null;

  // Position the controls before paint. The positions are written straight to
  // the buttons, so no frame shows a button in the wrong place. Measuring in
  // a frame instead made the buttons blink on every selection change.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const place = (
      element: HTMLElement | null,
      nodeId: string | null,
      mode: Mode,
      base: DOMRect,
    ) => {
      if (!element) return;
      const target = nodeId
        ? container.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(nodeId)}"]`)
        : null;
      const rect = target?.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) {
        element.style.visibility = "hidden";
        return;
      }
      const bottom = rect.bottom - base.top + container.scrollTop;
      const right = rect.right - base.left + container.scrollLeft;
      if (mode === "after") {
        const centre = rect.left - base.left + container.scrollLeft + rect.width / 2;
        element.style.left = `${centre}px`;
        element.style.top = `${bottom}px`;
      } else {
        element.style.left = `${right - 8}px`;
        element.style.top = `${bottom - 8}px`;
      }
      element.style.visibility = "visible";
    };

    const measure = () => {
      const base = container.getBoundingClientRect();
      place(afterRef.current, afterId, "after", base);
      place(insideRef.current, insideId, "inside", base);
    };

    measure();
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(container);
    window.addEventListener("resize", schedule);
    // Images finishing loading shift layout without resizing the container.
    container.addEventListener("load", schedule, true);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      container.removeEventListener("load", schedule, true);
    };
  }, [containerRef, afterId, insideId, document.updatedAt, breakpoint]);

  // Focus the first option when the menu opens, so keyboard users can pick.
  const menuOpen = menu !== null;
  useEffect(() => {
    if (!menuOpen) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [menuOpen]);

  // Close on Escape (returning focus to the trigger) or a click elsewhere.
  useEffect(() => {
    if (!menu) return;
    const triggerKey = `${menu.mode}:${menu.nodeId}`;
    const close = (returnFocus: boolean) => {
      setOpenMenu(null);
      if (returnFocus) {
        window.document
          .querySelector<HTMLElement>(`[data-add-trigger="${CSS.escape(triggerKey)}"]`)
          ?.focus();
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close(true);
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (menuRef.current?.contains(target)) return;
      if (target.closest("[data-add-trigger]")) return;
      close(false);
    };
    window.document.addEventListener("keydown", onKey);
    window.document.addEventListener("pointerdown", onPointer);
    return () => {
      window.document.removeEventListener("keydown", onKey);
      window.document.removeEventListener("pointerdown", onPointer);
    };
  }, [menu]);

  const toggle = (mode: Mode, nodeId: string, element: HTMLElement) => {
    if (menu && menu.mode === mode && menu.nodeId === nodeId) {
      setOpenMenu(null);
      return;
    }
    const left = parseFloat(element.style.left) || 0;
    const top = parseFloat(element.style.top) || 0;
    // The inside menu opens above the button's corner, the after menu below the plus.
    setOpenMenu(
      mode === "inside"
        ? { mode, nodeId, left: left - 52, top: top - 32 }
        : { mode, nodeId, left, top },
    );
  };

  const pick = (type: NodeType) => {
    if (!menu) return;
    if (menu.mode === "after") {
      store.getState().insertNodeAfter(menu.nodeId, type);
    } else {
      // Read the live child count, so the new element goes after the last child.
      const live = findNode(store.getState().history.present.root, menu.nodeId);
      store
        .getState()
        .insertNode(type, { parentId: menu.nodeId, index: live?.children.length ?? 0 });
    }
    setOpenMenu(null);
  };

  const selectedNode = selected;

  return (
    <>
      {afterId && selectedNode ? (
        <button
          ref={afterRef}
          type="button"
          data-add-trigger={`after:${afterId}`}
          aria-label={`Add an element after ${getNodeTitle(selectedNode)}`}
          aria-haspopup="menu"
          aria-expanded={menu?.mode === "after" && menu.nodeId === afterId}
          title="Add an element after this one"
          onClick={(event) => toggle("after", afterId, event.currentTarget)}
          className="absolute z-20 flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-primary bg-surface text-primary shadow-sm transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Plus className="size-3" aria-hidden="true" />
        </button>
      ) : null}

      {insideId && selectedNode ? (
        <button
          ref={insideRef}
          type="button"
          data-add-trigger={`inside:${insideId}`}
          aria-label={`Add an element inside ${getNodeTitle(selectedNode)}`}
          aria-haspopup="menu"
          aria-expanded={menu?.mode === "inside" && menu.nodeId === insideId}
          title="Add an element inside this container"
          onClick={(event) => toggle("inside", insideId, event.currentTarget)}
          className="absolute z-20 flex -translate-x-full -translate-y-full items-center gap-1 rounded-md border border-primary bg-primary px-2 py-1 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Plus className="size-3" aria-hidden="true" />
          Add inside
        </button>
      ) : null}

      {menu && selectedNode ? (
        <ElementMenu
          label={
            menu.mode === "inside"
              ? `Add an element inside ${getNodeTitle(selectedNode)}`
              : `Add an element after ${getNodeTitle(selectedNode)}`
          }
          left={menu.left}
          top={menu.top}
          menuRef={menuRef}
          onPick={pick}
        />
      ) : null}
    </>
  );
}
