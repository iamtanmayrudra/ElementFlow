# CompoForge

**Design once. Build everywhere.**
An AI-assisted visual website component builder with multi-framework code export.

This repository follows [`CompoForge_Product_and_NextJS_Implementation_Blueprint.md`](./CompoForge_Product_and_NextJS_Implementation_Blueprint.md).
**Current status: Phase 5 — AI builder** (on top of the Phase 4 responsive engine: "Create with AI" on `/components`, an "Ask AI" tab in the editor that applies validated patches as undoable steps, Anthropic or an offline demo provider; autosaves to browser storage; no export or server persistence yet). Schema details: [docs/COMPONENT_SCHEMA.md](./docs/COMPONENT_SCHEMA.md). Editor behaviour: [docs/EDITOR.md](./docs/EDITOR.md). Responsive model and CSS output: [docs/RESPONSIVE_ENGINE.md](./docs/RESPONSIVE_ENGINE.md). AI architecture, configuration and limits: [docs/AI_BUILDER.md](./docs/AI_BUILDER.md).

## Requirements

- Node.js 22+
- [pnpm](https://pnpm.io) (`npm install -g pnpm`)

## Getting started

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

| Script           | Purpose                              |
| ---------------- | ------------------------------------ |
| `pnpm dev`       | Start the development server         |
| `pnpm build`     | Production build                     |
| `pnpm start`     | Serve the production build           |
| `pnpm lint`      | ESLint                               |
| `pnpm typecheck` | TypeScript (`tsc --noEmit`, strict)  |
| `pnpm format`    | Prettier                             |
| `pnpm test`      | Vitest unit tests (`tests/unit`)     |

## Stack

Next.js (App Router, Cache Components) · React · TypeScript (strict) · Tailwind CSS v4 · Zustand · Zod · dnd-kit · Monaco Editor · JSZip.
Zustand and dnd-kit power the editor (Phase 3). Monaco and JSZip are installed for later phases and not yet used.

## Routes

| Route                   | Group         | Status                       |
| ----------------------- | ------------- | ---------------------------- |
| `/`                     | `(marketing)` | Landing page                 |
| `/login`, `/register`   | `(auth)`      | UI only — nothing is sent    |
| `/dashboard`            | `(workspace)` | Sample data                  |
| `/projects`             | `(workspace)` | Sample data                  |
| `/projects/new`         | `(workspace)` | Validated form, not saved    |
| `/projects/[projectId]` | `(workspace)` | Sample data                  |
| `/components`           | `(workspace)` | Create with AI; lists fixture and browser-saved components |
| `/templates`, `/settings` | `(workspace)` | Empty states               |
| `/editor/[componentId]` | —             | Visual editor (`hero-section`, `signup-card`, and any browser-saved `ai-…` document); edits autosave to localStorage |
| `/api/health`           | —             | Health check                 |
| `/api/ai/status`        | —             | Active AI provider (`anthropic` or `demo`) |
| `/api/ai/generate`      | —             | POST a prompt, returns a validated component document |
| `/api/ai/modify`        | —             | POST an instruction and document, returns a validated patch |

## Configuration

Copy `.env.example` to `.env.local`. Without `ANTHROPIC_API_KEY` the AI builder runs in demo mode (a small offline generator, shown as "Demo mode" in the UI). See [docs/AI_BUILDER.md](./docs/AI_BUILDER.md) for `COMPOFORGE_AI_PROVIDER`, `COMPOFORGE_AI_MODEL`, `COMPOFORGE_AI_EFFORT`, limits and the API contract.

## Structure

```
src/
  app/         Routes, layouts, error/not-found (thin; no business logic)
  components/  ui/ primitives, layout/ shell, feedback/ states
  features/    Product features (auth, dashboard, projects, + empty stubs for later phases)
  core/        Framework-independent schema, renderer, editor ops, generators
  lib/         Shared constants and helpers (cn, formatting)
tests/         unit / integration / e2e / fixtures
```

`core/` must not import from `app/`, `components/` or `features/`, so it can later be extracted into a workspace package.

## Design tokens

Colour, radius and layout metrics are CSS variables in `src/app/globals.css` (light + `prefers-color-scheme: dark`), exposed to Tailwind through `@theme inline` (e.g. `bg-primary`, `text-muted-foreground`).

## Known limitations

- Sample data only; there is no database or API. Data access goes through `features/projects/services/projects.service.ts`.
- Authentication and project creation are placeholders. Editor documents are saved only in this browser's localStorage (key `compoforge:document:<id>`); server persistence arrives in Phase 8.
- shadcn/ui and Radix are not initialised; the `components/ui` primitives are small hand-written equivalents (class-variance-authority + tailwind-merge). Adopting shadcn later is straightforward.
- Tests cover `core/` (schema, tree operations, style resolver, responsive CSS generation, renderer, history, editor commands) and the editor store. There are no component or end-to-end tests yet; the UI was verified by hand in a browser.
- The editor needs a viewport of at least 1024px wide; smaller screens show a notice. There is no manual zoom (the preview only scales down automatically to fit), no Templates/Assets tab, no framework selector, Copy code or Export (Phases 6–7), and no raw-CSS editor. Margin and padding are edited as shorthand, not per side.
- Dragging by keyboard is not supported; keyboard users add components by activating a palette item and reorder with Alt+Arrow Up/Down.
- Editor ids are looked up in browser storage on the client, so an unknown id shows a not-found message after the page loads rather than a 404 response.
- AI: the Anthropic provider has not been run against the live API in this project (no key during development); demo mode is the tested path. Rate limiting is in-memory per server instance. AI documents exist only in the browser that created them. Details in [docs/AI_BUILDER.md](./docs/AI_BUILDER.md).
- Next.js `next.config.ts` enables Cache Components, Partial Prefetching and React Compiler (create-next-app defaults for this version).
- `AGENTS.md` is generated by Next.js and tells coding agents to consult `node_modules/next/dist/docs/` for version-specific APIs.
