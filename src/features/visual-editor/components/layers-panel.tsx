"use client";

import { isElementAllowed } from "@/core/schema/element-access";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useDraggable } from "@dnd-kit/core";
import { ChevronDown, ChevronRight, Plus, Smartphone, Tablet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  NODE_DEFINITIONS,
  NODE_TYPES,
  type NodeType,
} from "@/core/schema/node-types";
import { getNodePath } from "@/core/editor/tree-operations";
import { overriddenBreakpoints } from "@/core/responsive/responsive-styles";
import { BREAKPOINT_LABELS } from "@/core/schema/breakpoint";
import type { ComponentNode } from "@/core/schema/node.schema";
import type { DragData } from "../hooks/use-editor-dnd";
import { useEditorStore } from "../store/editor-store-context";
import { selectDocument } from "../store/editor.store";
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  NODE_ICONS,
  getNodePreview,
  getNodeTitle,
} from "../utils/node-display";

interface Row {
  node: ComponentNode;
  depth: number;
  parentId: string | null;
}

function flatten(root: ComponentNode, collapsed: ReadonlySet<string>): Row[] {
  const rows: Row[] = [];
  const visit = (
    node: ComponentNode,
    depth: number,
    parentId: string | null,
  ) => {
    rows.push({ node, depth, parentId });
    if (collapsed.has(node.id)) return;
    for (const child of node.children) visit(child, depth + 1, node.id);
  };
  visit(root, 0, null);
  return rows;
}

interface LayerRowProps {
  row: Row;
  selected: boolean;
  focusable: boolean;
  hasChildren: boolean;
  collapsed: boolean;
  isRoot: boolean;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>, row: Row) => void;
}

function LayerRow({
  row,
  selected,
  focusable,
  hasChildren,
  collapsed,
  isRoot,
  onSelect,
  onToggle,
  onKeyDown,
}: LayerRowProps) {
  const { node, depth } = row;
  const Icon = NODE_ICONS[node.type];
  const title = getNodeTitle(node);
  const preview = node.name ? null : getNodePreview(node);
  const overrides = overriddenBreakpoints(node.styles);

  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: `layer:${node.id}`,
    disabled: isRoot,
    data: {
      payload: { kind: "move", id: node.id },
      label: title,
    } satisfies DragData,
  });

  return (
    <div
      ref={setNodeRef}
      {...(isRoot ? {} : listeners)}
      role="treeitem"
      aria-level={depth + 1}
      aria-selected={selected}
      aria-expanded={hasChildren ? !collapsed : undefined}
      data-layer-id={node.id}
      tabIndex={focusable ? 0 : -1}
      onClick={() => onSelect(node.id)}
      onKeyDown={(event) => onKeyDown(event, row)}
      className={cn(
        "flex h-8 cursor-default items-center gap-1 rounded-md pr-2 text-sm",
        selected
          ? "bg-primary-soft text-primary"
          : "text-foreground hover:bg-muted",
        isDragging && "opacity-40",
      )}
      style={{ paddingLeft: depth * 14 + 4 }}
    >
      {hasChildren ? (
        <button
          type="button"
          tabIndex={-1}
          aria-label={collapsed ? `Expand ${title}` : `Collapse ${title}`}
          onClick={(event) => {
            event.stopPropagation();
            onToggle(node.id);
          }}
          onPointerDown={(event) => event.stopPropagation()}
          className="flex size-5 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-border"
        >
          {collapsed ? (
            <ChevronRight className="size-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="size-3.5" aria-hidden="true" />
          )}
        </button>
      ) : (
        <span className="size-5 shrink-0" aria-hidden="true" />
      )}
      <Icon
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span className="truncate font-medium">{title}</span>
      {preview ? (
        <span className="truncate text-xs text-muted-foreground">
          {preview}
        </span>
      ) : null}
      {overrides.length > 0 ? (
        <span
          className="ml-auto flex shrink-0 items-center gap-0.5 text-primary"
          title={`Has ${overrides.map((bp) => BREAKPOINT_LABELS[bp].toLowerCase()).join(" and ")} overrides`}
        >
          {overrides.map((bp) => {
            const BpIcon = bp === "tablet" ? Tablet : Smartphone;
            return <BpIcon key={bp} className="size-3" aria-hidden="true" />;
          })}
          <span className="sr-only">
            Has {overrides.join(" and ")} overrides
          </span>
        </span>
      ) : null}
    </div>
  );
}

/**
 * Adds a layer of the chosen type after the selected layer, or at the end of
 * the page when nothing is selected. The new layer becomes the selection.
 */
function AddLayerControl() {
  const toast = useToast();
  const insertNode = useEditorStore((s) => s.insertNode);
  const plan = useEditorStore((s) => s.plan);
  const [type, setType] = useState<NodeType>("container");

  const add = () => {
    const result = insertNode(type);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(`Added a ${NODE_DEFINITIONS[type].label.toLowerCase()} layer.`);
  };

  return (
    <div className="flex items-center gap-2 border-b p-2">
      <label htmlFor="add-layer-type" className="sr-only">
        Layer type
      </label>
      <Select
        id="add-layer-type"
        value={type}
        onChange={(event) => setType(event.target.value as NodeType)}
        className="h-8 flex-1"
      >
        {CATEGORY_ORDER.map((category) => (
          <optgroup key={category} label={CATEGORY_LABELS[category]}>
            {NODE_TYPES.filter((t) => NODE_DEFINITIONS[t].category === category).map((t) => (
              <option key={t} value={t} disabled={!isElementAllowed(plan, t)}>
                {NODE_DEFINITIONS[t].label}
                {isElementAllowed(plan, t) ? "" : " (Pro)"}
              </option>
            ))}
          </optgroup>
        ))}
      </Select>
      <Button size="sm" variant="secondary" onClick={add}>
        <Plus aria-hidden="true" />
        Add layer
      </Button>
    </div>
  );
}

export function LayersPanel() {
  const document = useEditorStore(selectDocument);
  const selectedId = useEditorStore((s) => s.selectedNodeId);
  const selectNode = useEditorStore((s) => s.selectNode);
  const treeRef = useRef<HTMLDivElement>(null);
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(
    new Set(),
  );

  // Ancestors of the selection stay open so the selected layer is always visible.
  const collapsed = useMemo(() => {
    const path = selectedId ? getNodePath(document.root, selectedId) : null;
    if (!path) return collapsedIds;
    const open = new Set(path.slice(0, -1));
    return new Set([...collapsedIds].filter((id) => !open.has(id)));
  }, [collapsedIds, document.root, selectedId]);

  const rows = useMemo(
    () => flatten(document.root, collapsed),
    [document.root, collapsed],
  );

  useEffect(() => {
    if (!selectedId) return;
    treeRef.current
      ?.querySelector(`[data-layer-id="${CSS.escape(selectedId)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  const toggle = (id: string) => {
    const isAncestorOfSelection =
      selectedId && id !== selectedId
        ? getNodePath(document.root, selectedId)?.includes(id)
        : false;
    // Collapsing a layer that contains the selection moves the selection to it.
    if (isAncestorOfSelection) selectNode(id);
    setCollapsedIds((current) => {
      const next = new Set(current);
      if (collapsed.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const focusRow = (id: string) => {
    selectNode(id);
    treeRef.current
      ?.querySelector<HTMLElement>(`[data-layer-id="${CSS.escape(id)}"]`)
      ?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, row: Row) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const index = rows.findIndex((r) => r.node.id === row.node.id);
    const hasChildren = row.node.children.length > 0;

    switch (event.key) {
      case "ArrowDown":
        if (rows[index + 1]) focusRow(rows[index + 1].node.id);
        break;
      case "ArrowUp":
        if (rows[index - 1]) focusRow(rows[index - 1].node.id);
        break;
      case "Home":
        focusRow(rows[0].node.id);
        break;
      case "End":
        focusRow(rows[rows.length - 1].node.id);
        break;
      case "ArrowRight":
        if (hasChildren && collapsed.has(row.node.id)) toggle(row.node.id);
        else if (hasChildren) focusRow(row.node.children[0].id);
        break;
      case "ArrowLeft":
        if (hasChildren && !collapsed.has(row.node.id)) toggle(row.node.id);
        else if (row.parentId) focusRow(row.parentId);
        break;
      case "Enter":
      case " ":
        selectNode(row.node.id);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  // Exactly one row is in the tab order: the selection, or else the first row.
  const focusableId = rows.some((r) => r.node.id === selectedId)
    ? selectedId
    : rows[0].node.id;

  return (
    <div className="flex min-h-full flex-col">
      <AddLayerControl />
      <div
        ref={treeRef}
        role="tree"
        aria-label="Layers"
        data-dnd-surface="layers"
        className="min-h-full flex-1 space-y-0.5 p-2"
      >
        {rows.map((row) => (
          <LayerRow
            key={row.node.id}
            row={row}
            selected={row.node.id === selectedId}
            focusable={row.node.id === focusableId}
            hasChildren={row.node.children.length > 0}
            collapsed={collapsed.has(row.node.id)}
            isRoot={row.parentId === null}
            onSelect={selectNode}
            onToggle={toggle}
            onKeyDown={onKeyDown}
          />
        ))}
      </div>
    </div>
  );
}
