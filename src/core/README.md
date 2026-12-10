# Core business module

`src/core/` holds CompoForge's business logic: the component document model,
the editor's tree and history rules, responsive style resolution, the preview
renderer, the AI patch rules, and the code generators.

Everything here is framework-independent in the sense that matters for the
product: it does not depend on the Next.js app, React components, feature
modules, stores or services. It can be imported by the UI, by server code and
by tests. The UI reads from `core/`; `core/` never reads from the UI.

## Boundary rule

`core/` may import only from:

- other `core/` modules,
- npm packages (`zod`, `prettier`, `react` for rendering and icon markup).

It must not import from `src/app`, `src/components`, `src/features`,
`src/services`, `src/store` or `src/hooks`. This keeps the business rules
testable in plain Node and stops UI concerns leaking into them. Route files
and feature modules call into `core/`; they do not reimplement it.

## Modules

| Folder | Responsibility | Main exports |
|---|---|---|
| `schema/` | Document types, validation and the allowed vocabulary | `parseComponentDocument`, `componentDocumentSchema`, `NODE_TYPES`, `FRAMEWORKS`, `BREAKPOINTS`, `STYLE_PROPERTIES`, `TOKEN_GROUPS` |
| `editor/` | Tree operations, node creation, commands and undo/redo history | `insertNode`, `moveNode`, `removeNode`, `duplicateNode`, `updateNode`, `createNode`, `applyNodeChange`, `createHistory`, `undoHistory`, `redoHistory` |
| `responsive/` | Breakpoint resolution and desktop-first CSS output | `mergeResponsiveStyles`, `generateResponsiveCss`, `overriddenBreakpoints` |
| `renderer/` | Turns a document into preview React elements and resolves styles for them | `ComponentRenderer`, `COMPONENT_REGISTRY`, `resolveNodeStyle` |
| `ai/` | Prompt building, response parsing, validated patches and the AI service | `createAIComponentService`, `buildGenerateSystemPrompt`, `buildModifySystemPrompt`, `applyPatch`, `resolvePatch`, `extractJson` |
| `generators/` | Framework-specific code output | `generateComponent`, `generateStarter`, `GENERATORS`, `EXPORT_CAPABILITIES`, `buildIR` |

### schema/

The single source of truth for what a component may contain. Every document
from a trust boundary (storage, AI output, samples) is parsed with
`parseComponentDocument` before use.

- Node types are the list in `node-types.ts`. Adding one means updating the
  schema, the renderer registry, the editor's node definitions and every
  generator writer.
- Style values pass through `style-properties.ts` and `url.ts`, which allow
  only safe values and hrefs/image sources.
- Limits: schema version `1`, at most 32 levels of nesting and 2000 nodes per
  document.
- Full format: [docs/COMPONENT_SCHEMA.md](../../docs/COMPONENT_SCHEMA.md).

### editor/

Pure functions that take a document and return a new one. Nothing mutates its
input. `commands.ts` wraps these as named operations for the editor store, and
`history.ts` keeps up to 100 steps of undo and redo, with optional coalescing
so that typing becomes one step.

Failures are reported as `TreeOperationError` with a stable `TreeErrorCode`,
not thrown as generic errors, so the UI can show a specific message.

Full editor behaviour: [docs/EDITOR.md](../../docs/EDITOR.md).

### responsive/

Desktop is the base. Tablet and mobile are overrides that generate
`max-width` media queries. The layers apply like this: desktop uses the base;
tablet uses the base then tablet; mobile uses the base, then tablet, then
mobile. Later layers win.

Full rules: [docs/RESPONSIVE_ENGINE.md](../../docs/RESPONSIVE_ENGINE.md).

### renderer/

Builds the preview with React elements from `COMPONENT_REGISTRY`, which has
one renderer per node type. `resolveNodeStyle` applies the responsive cascade
and resolves `token(group.name)` references to their values.

### ai/

The AI feature's business rules, with no network code:

- `prompt-builder.ts` builds the system and user messages.
- `json.ts` and `format-issues.ts` read the model's output and produce
  repair messages.
- `patch.ts` defines the change format the AI may return: at most 50
  operations, checked by `resolvePatch` before anything is applied.
- `service.ts` runs the request through a provider passed to
  `createAIComponentService`, checks and retries (up to 3 attempts by default)
  and returns either a validated result or an `AIServiceError`.
- Limits: prompts are 3 to 1000 characters; documents sent to the model are
  at most 200,000 characters.

Because the provider is passed in, tests use a fake provider. Provider code
does not live in `core/`.

Full flow: [docs/AI_BUILDER.md](../../docs/AI_BUILDER.md).

### generators/

Turns a validated document into source files for six targets: HTML/CSS/JS,
React, Vue, Angular, Shopify Liquid and Laravel Blade. Each generator follows
the same steps:

1. `buildIR` flattens the document into an intermediate representation with
   resolved tokens, safe attributes, icon references and warnings.
2. A writer (`writers/`) emits markup, and each generator emits its files.
3. `formatSource` runs Prettier over every file. A file that does not parse
   fails with `GenerationError("invalid-output")`, so broken code is never
   returned.

Starter projects exist for HTML, React and Vue only. The export page reads
`EXPORT_CAPABILITIES`, so the UI and the generators agree on what is
available.

Text is escaped with numeric character references (`escapeMarkup`), so the
same output is valid in HTML, JSX, Vue, Angular and Blade. Warning codes
(`no-behaviour`, `link-disabled`, `image-disabled`, `shopify-static`,
`name-truncated`) describe what a target cannot express.

Full details, compatibility matrix and limits:
[docs/CODE_GENERATION.md](../../docs/CODE_GENERATION.md).

## Tests

| Area | Test file |
|---|---|
| Schema and validation | `tests/unit/schema.test.ts` |
| Tree operations and commands | `tests/unit/tree-operations.test.ts`, `tests/unit/commands.test.ts` |
| History | `tests/unit/history.test.ts` |
| Responsive CSS and style resolution | `tests/unit/responsive-css.test.ts`, `tests/unit/style-resolver.test.ts` |
| Renderer | `tests/unit/renderer.test.ts` |
| AI rules and service | `tests/unit/ai-core.test.ts`, `tests/unit/ai-service.test.ts` |
| Generators (all six targets, type-checks the React output) | `tests/unit/generators.test.ts` |
| Export archive | `tests/unit/export-archive.test.ts` |

The shared sample document used by the generator tests is
`tests/fixtures/coverage-document.ts`. It covers every node type, every
breakpoint override, token references, escaping characters, icons and form
controls.

Run them with `pnpm test`. Core code should have a unit test that runs without
a browser.

## Adding to this module

1. Put the rule in `core/` as a pure function, with its types in the nearest
   `schema/` file.
2. Validate any new input with Zod at the point it enters the system.
3. Add a unit test under `tests/unit/`.
4. Keep UI wiring in `src/features/` and route handling in `src/app/`.
