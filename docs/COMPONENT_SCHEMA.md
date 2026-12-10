# Component document schema (v1)

The component document is the contract between the visual editor, the AI builder, the renderer and the code generators. Code lives in `src/core/` and must not import from `app/`, `components/` or `features/`.

## Shape

```ts
interface ComponentDocument {
  id: string;                 // [A-Za-z0-9_-]{1,64}
  schemaVersion: 1;
  name: string;
  root: ComponentNode;
  tokens: DesignTokens;       // defaults to empty groups
  breakpoints: { desktop; tablet; mobile }; // preview widths (px), desktop > tablet > mobile
  createdAt?: string;         // ISO 8601
  updatedAt?: string;
}

interface ComponentNode {
  id: string;                 // stable, unique within the document
  type: NodeType;             // registered types only
  name?: string;              // layer name shown in the editor
  props: Record<string, unknown>; // validated per type (see node-types.ts)
  styles: { base: StyleMap; responsive?: { tablet?: StyleMap; mobile?: StyleMap } };
  children: ComponentNode[];
}
```

Differences from the blueprint's starting contract:

- `type` is the closed `NodeType` union, not `string`.
- `responsive` only has `tablet` and `mobile`. Desktop _is_ the base layer, so a `desktop` override would be ambiguous.
- `tokens` and `breakpoints` were added (the blueprint lists tokens and configurable breakpoints as later additions).

## Node types

`section`, `container`, `flex`, `grid`, `card` (containers) · `heading`, `paragraph`, `button`, `link`, `image`, `icon`, `badge`, `divider`, `input`, `textarea`, `checkbox`, `select` (leaves). Each type's props schema, default props and default styles live in `src/core/schema/node-types.ts`. Props objects are strict: unknown keys are rejected.

## Styles

- Property names are camelCase and come from an allowlist (`style-properties.ts`).
- Values are strings or finite numbers; values containing `;`, `{`, `}`, `<`, `>`, `\`, `url(`, `expression(`, `javascript:`, `@import` or comments are rejected.
- Numbers are passed through to React unchanged (React adds `px` to unitless numbers for length properties).
- **Tokens:** a value may reference a design token as `token(group.name)`, e.g. `token(colors.primary)`. Groups: `colors`, `spacing`, `fontSizes`, `radii`, `shadows`. Unknown references fail validation.

## Responsive cascade

Desktop-first, matching stacked `max-width` media queries in exported CSS:

| Active breakpoint | Layers applied (in order) |
| ----------------- | ------------------------- |
| desktop           | base                      |
| tablet            | base → tablet             |
| mobile            | base → tablet → mobile    |

`core/responsive` implements the cascade; `core/renderer/style-resolver.ts` adds token resolution.

## Validation

Always parse untrusted input (AI output, storage, imports, API payloads) with `parseComponentDocument()`. Besides the Zod schema it:

- rejects trees deeper than 32 levels or with more than 2000 nodes **before** the recursive parse runs;
- requires unique node ids;
- rejects children on leaf nodes;
- allows only `http(s)`, `mailto:`, `tel:`, site-relative and `#` link targets, and `https:` or site-relative image sources.

## Rendering and security

`core/renderer` renders only types present in `COMPONENT_REGISTRY`. Text is always rendered as React children (escaped), never as HTML, and props are re-validated per node at render time, falling back to the type's defaults. The preview executes no document-provided JavaScript. When a future feature allows user JavaScript, that preview must move into a sandboxed iframe (blueprint §12).

## Editing

`core/editor/tree-operations.ts` provides pure, immutable operations (`insertNode`, `removeNode`, `moveNode`, `duplicateNode`, `setNodeProps`, `setNodeStyles`, …) with structural sharing. Invalid operations throw `TreeOperationError` with a `code`. `createNode(type)` builds a node with the type's defaults and a fresh id.

## Versioning

`CURRENT_SCHEMA_VERSION` is 1. Bump it and add a migration whenever a change would invalidate saved documents.

## Known gaps (planned)

- Form controls inside `input`/`textarea`/`select` use a fixed baseline style; per-element styling is not modelled yet.
- No interactions, assets, accessibility metadata or variants.
- CSS output (media queries) and its verification belong to Phase 4; Phase 2 resolves styles for a single active breakpoint.
