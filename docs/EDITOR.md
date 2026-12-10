# Visual editor (Phase 3)

Route: `/editor/[componentId]`. Code: `src/features/visual-editor/` (UI, store, hooks) and `src/core/editor/` (framework-independent history, commands and tree operations).

## Layout

- **Left panel** — *Components* palette (drag, or click to insert) and *Layers* tree.
- **Centre** — canvas rendered by the same renderer used for export, at the selected breakpoint width (default 1440 / 768 / 375 px), scaled down to fit when the panel is narrower.
- **Right panel** — properties inspector for the selected node.
- **Toolbar** — back link, name, Undo/Redo, breakpoint switch, save status, Reset.

## Interactions

| Action | How |
| --- | --- |
| Select | Click on the canvas or a layer |
| Add | Drag from the palette, or select a container and click a palette item |
| Move | Drag the selection chip on the canvas, or drag a layer row; Alt+Arrow Up/Down reorders among siblings |
| Edit | Inspector fields (content, layout, spacing, typography, colours, borders) |
| Duplicate / Delete | Inspector buttons, Ctrl/Cmd+D, Delete/Backspace |
| Undo / Redo | Toolbar, Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z or Ctrl+Y |
| Deselect | Esc |
| Reset | Toolbar, two clicks to confirm; it is itself undoable |

Shortcuts are ignored while typing in an input, textarea, select or contenteditable.

## Responsive editing

Styles cascade desktop-first. Editing on **Desktop** writes the base style; editing on **Tablet** or **Mobile** writes an override for that breakpoint only (tablet overrides also apply on mobile unless mobile overrides them). The inspector shows a note, the override count and **Clear all** when a breakpoint is active. Breakpoint widths are editable in the toolbar, and a collapsible panel under the canvas shows the generated media-query CSS. Details: [RESPONSIVE_ENGINE.md](./RESPONSIVE_ENGINE.md).

## AI tab (Phase 5)

The left panel has an **AI** tab next to Components and Layers. Describe a change ("Make the heading bigger and center it") and press Apply. The change applies to the selected node, or to the whole component when nothing is selected. Each AI change is one undo step, and a note with **Undo** confirms it. If the request cannot be expressed as a supported edit, the panel shows the reason and leaves the document unchanged. Details: [AI_BUILDER.md](./AI_BUILDER.md).

## Design decisions

- **Hit-testing is geometry-based.** Canvas content is `pointer-events: none`; clicks and drops are resolved from bounding rectangles of `[data-node-id]` elements, so the rendered output stays free of editor-only handlers. dnd-kit only provides sensors and the drag overlay; drop targets come from `resolveDrop` in `core/editor/commands.ts`.
- **Every change is a validated command.** `applyNodeChange` validates props with the node type's schema, restricts style properties to the allowlist, checks values and `token(...)` references, and applies all-or-nothing. Invalid input shows an inline error and changes nothing.
- **History is snapshot-based** (100 steps) over an immutable document with structural sharing. Consecutive edits to the same field coalesce into one undo step.
- **AI patches** go through `applyAiPatch` in the editor store: the server returns a resolved patch, the client applies it to its current document, and the result is one commit. Edits made while a request was running are kept.
- **Persistence** is debounced (600 ms) to localStorage, flushed on page hide and unmount. Stored data is re-validated with `parseComponentDocument` on load; invalid data falls back to the original sample.

## Not included yet

Manual zoom, Templates/Assets tabs, framework selector, Copy code/Export (Phases 6–7), server persistence (Phase 8), a raw CSS editor, per-side spacing, keyboard dragging.
