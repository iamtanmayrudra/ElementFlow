"use client";

import { ArrowDown, ArrowUp, Copy, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  countOverrides,
  mergeResponsiveStyles,
} from "@/core/responsive/responsive-styles";
import { BREAKPOINT_LABELS } from "@/core/schema/breakpoint";
import type { ComponentNode } from "@/core/schema/node.schema";
import { NODE_DEFINITIONS } from "@/core/schema/node-types";
import type { StyleProperty, StyleValue } from "@/core/schema/style-properties";
import {
  CheckboxField,
  ColorField,
  SelectField,
  TextField,
} from "../inspector/field-controls";
import { ImageSourceField } from "../inspector/image-source-field";
import { PROP_FIELDS, type PropFieldConfig } from "../inspector/prop-fields";
import {
  STYLE_SECTIONS,
  UNITLESS_PROPERTIES,
  type StyleFieldConfig,
} from "../inspector/style-fields";
import { useEditorStore } from "../store/editor-store-context";
import { selectSelectedNode } from "../store/editor.store";
import { NODE_ICONS } from "../utils/node-display";

/** Raw input → stored style value; blank clears the declaration. */
function toStyleValue(property: StyleProperty, raw: string): StyleValue | null {
  const value = raw.trim();
  if (!value) return null;
  if (UNITLESS_PROPERTIES.has(property) && /^-?\d*\.?\d+$/.test(value)) {
    return Number(value);
  }
  return value;
}

function propDisplayValue(node: ComponentNode, field: PropFieldConfig): string {
  const value = node.props[field.key];
  if (Array.isArray(value)) return value.join("\n");
  return value === undefined || value === null ? "" : String(value);
}

function PropField({
  node,
  field,
}: {
  node: ComponentNode;
  field: PropFieldConfig;
}) {
  const updateNode = useEditorStore((s) => s.updateNode);
  const id = `prop-${node.id}-${field.key}`;
  const set = (value: unknown) =>
    updateNode(node.id, { props: { [field.key]: value } });

  switch (field.kind) {
    case "image-source":
      return <ImageSourceField node={node} field={field} />;
    case "checkbox":
      return (
        <CheckboxField
          id={id}
          label={field.label}
          hint={field.hint}
          checked={node.props[field.key] === true}
          onCommit={set}
        />
      );
    case "select":
      return (
        <SelectField
          id={id}
          label={field.label}
          hint={field.hint}
          value={propDisplayValue(node, field)}
          options={field.options ?? []}
          onCommit={(raw) => set(field.numeric ? Number(raw) : raw)}
        />
      );
    case "number":
      return (
        <TextField
          id={id}
          label={field.label}
          hint={field.hint}
          value={propDisplayValue(node, field)}
          onCommit={(raw) => set(raw.trim() === "" ? undefined : Number(raw))}
        />
      );
    case "lines":
      return (
        <TextField
          id={id}
          label={field.label}
          hint={field.hint}
          multiline
          rows={4}
          value={propDisplayValue(node, field)}
          onCommit={(raw) =>
            set(
              raw
                .split("\n")
                .map((line) => line.trim())
                .filter(Boolean),
            )
          }
        />
      );
    default:
      return (
        <TextField
          id={id}
          label={field.label}
          hint={field.hint}
          placeholder={field.placeholder}
          multiline={field.kind === "textarea"}
          value={propDisplayValue(node, field)}
          onCommit={(raw) =>
            set(field.optional && raw === "" ? undefined : raw)
          }
        />
      );
  }
}

function StyleField({
  node,
  field,
}: {
  node: ComponentNode;
  field: StyleFieldConfig;
}) {
  const updateNode = useEditorStore((s) => s.updateNode);
  const breakpoint = useEditorStore((s) => s.breakpoint);

  const ownLayer =
    breakpoint === "desktop"
      ? node.styles.base
      : (node.styles.responsive?.[breakpoint] ?? {});
  const own = ownLayer[field.property];
  const effective = mergeResponsiveStyles(node.styles, breakpoint)[
    field.property
  ];

  const id = `style-${node.id}-${breakpoint}-${field.property}`;
  const value = own === undefined ? "" : String(own);
  const inherited = effective === undefined ? undefined : String(effective);
  const overridden = breakpoint !== "desktop" && own !== undefined;
  const commit = (raw: string) =>
    updateNode(node.id, {
      styles: { [field.property]: toStyleValue(field.property, raw) },
    });

  if (field.kind === "select") {
    return (
      <SelectField
        id={id}
        label={field.label}
        value={value}
        options={field.options ?? []}
        emptyLabel={inherited ? `Default (${inherited})` : "Default"}
        overridden={overridden}
        onCommit={commit}
      />
    );
  }
  if (field.kind === "color") {
    return (
      <ColorField
        id={id}
        label={field.label}
        value={value}
        effective={inherited}
        overridden={overridden}
        onCommit={commit}
      />
    );
  }
  return (
    <TextField
      id={id}
      label={field.label}
      value={value}
      placeholder={inherited ?? field.placeholder}
      overridden={overridden}
      onCommit={commit}
    />
  );
}

function NodeInspector({ node }: { node: ComponentNode }) {
  const breakpoint = useEditorStore((s) => s.breakpoint);
  const rootId = useEditorStore((s) => s.history.present.root.id);
  // One selector per action: selectors must return stable values.
  const updateNode = useEditorStore((s) => s.updateNode);
  const duplicateNode = useEditorStore((s) => s.duplicateNode);
  const removeNode = useEditorStore((s) => s.removeNode);
  const moveNodeBy = useEditorStore((s) => s.moveNodeBy);
  const clearOverrides = useEditorStore((s) => s.clearOverrides);
  const overrideCount = countOverrides(node.styles, breakpoint);

  const definition = NODE_DEFINITIONS[node.type];
  const Icon = NODE_ICONS[node.type];
  const isRoot = node.id === rootId;
  const display = mergeResponsiveStyles(node.styles, breakpoint).display;
  const context = {
    type: node.type,
    display: display === undefined ? undefined : String(display),
  };
  const propFields = PROP_FIELDS[node.type];

  return (
    <div className="divide-y">
      <div className="space-y-3 p-3">
        <div className="flex items-center gap-2">
          <Icon className="size-4 text-primary" aria-hidden="true" />
          <h2 className="flex-1 text-sm font-semibold">{definition.label}</h2>
          <div
            className="flex gap-0.5"
            role="toolbar"
            aria-label="Element actions"
          >
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label="Move up"
              title="Move up (Alt+↑)"
              disabled={isRoot}
              onClick={() => moveNodeBy(node.id, -1)}
            >
              <ArrowUp />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label="Move down"
              title="Move down (Alt+↓)"
              disabled={isRoot}
              onClick={() => moveNodeBy(node.id, 1)}
            >
              <ArrowDown />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label="Duplicate"
              title="Duplicate (Ctrl+D)"
              disabled={isRoot}
              onClick={() => duplicateNode(node.id)}
            >
              <Copy />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 hover:text-destructive"
              aria-label="Delete"
              title="Delete (Del)"
              disabled={isRoot}
              onClick={() => removeNode(node.id)}
            >
              <Trash2 />
            </Button>
          </div>
        </div>
        <TextField
          id={`name-${node.id}`}
          label="Layer name"
          value={node.name ?? ""}
          placeholder={definition.label}
          onCommit={(raw) => updateNode(node.id, { name: raw })}
        />
        {breakpoint !== "desktop" ? (
          <p
            role="note"
            className="rounded-md bg-primary-soft px-2.5 py-2 text-xs text-primary"
          >
            Editing <strong>{BREAKPOINT_LABELS[breakpoint]}</strong> overrides.
            Style changes apply at this width and below. Clear a field to
            inherit from larger screens.
            <span className="mt-1.5 flex items-center justify-between gap-2 border-t border-primary/15 pt-1.5">
              <span>
                {overrideCount === 0
                  ? "No overrides on this element."
                  : `${overrideCount} override${overrideCount === 1 ? "" : "s"} on this element.`}
              </span>
              {overrideCount > 0 ? (
                <button
                  type="button"
                  onClick={() => clearOverrides(node.id)}
                  className="rounded-sm font-medium underline underline-offset-2 hover:no-underline"
                >
                  Clear all
                </button>
              ) : null}
            </span>
          </p>
        ) : null}
      </div>

      {propFields.length > 0 ? (
        <section aria-label="Content" className="space-y-3 p-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Content
          </h3>
          {propFields.map((field) => (
            <PropField key={field.key} node={node} field={field} />
          ))}
        </section>
      ) : null}

      {STYLE_SECTIONS.map((section) => {
        const fields = section.fields.filter((f) => !f.when || f.when(context));
        if (fields.length === 0) return null;
        return (
          <details
            key={section.id}
            open={section.defaultOpen}
            className="group"
          >
            <summary className="cursor-pointer select-none px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground">
              {section.title}
            </summary>
            <div className="space-y-3 px-3 pb-4">
              {fields.map((field) => (
                <StyleField key={field.property} node={node} field={field} />
              ))}
            </div>
          </details>
        );
      })}
    </div>
  );
}

/** Right panel: inspector for the selected node. */
export function PropertiesPanel() {
  const node = useEditorStore(selectSelectedNode);
  const breakpoint = useEditorStore((s) => s.breakpoint);

  return (
    <aside
      aria-label="Properties"
      className="w-72 shrink-0 overflow-y-auto border-l bg-surface"
    >
      {node ? (
        // Keyed so field drafts never leak between nodes or breakpoints.
        <NodeInspector key={`${node.id}:${breakpoint}`} node={node} />
      ) : (
        <div className="p-4 text-sm text-muted-foreground">
          <h2 className="mb-1 font-semibold text-foreground">Properties</h2>
          Select an element on the canvas or in the Layers tab to edit it.
        </div>
      )}
    </aside>
  );
}
