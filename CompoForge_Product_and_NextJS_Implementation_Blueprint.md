# CompoForge --- Product & Next.js Implementation Blueprint

**Tagline:** Design once. Build everywhere.\
**Product:** AI-assisted visual website component builder with
multi-framework code export.\
**Recommended stack:** Next.js, TypeScript, Tailwind CSS, React,
Zustand, dnd-kit, Zod and Monaco Editor.

> Naming note: CompoForge is a proposed brand name. Before public
> launch, verify domain availability, social handles, company names and
> relevant trademarks in the markets where you intend to operate.

------------------------------------------------------------------------

## 1. Product vision

CompoForge lets users create reusable website components in two
complementary ways:

1.  **Visual builder:** Drag elements onto a canvas and customize them
    through a properties panel.
2.  **AI builder:** Describe a component in natural language and
    generate an editable starting point.

Both experiences must produce and edit the same framework-independent
component document. Users can then preview and export the component for
supported targets:

-   HTML, CSS and JavaScript
-   React JSX and TypeScript TSX
-   Vue
-   Angular
-   Shopify Liquid
-   Laravel Blade

The product should not be designed as six separate editors. It should
have one editor, one universal document model, and separate
framework-specific code generators.

## 2. Product principles

-   **Schema first:** The saved component document is the source of
    truth, not generated code.
-   **One editor:** AI-generated and manually created components open in
    the same visual editor.
-   **Framework adapters:** Each output framework has its own generator
    and compatibility rules.
-   **Responsive by design:** Breakpoint overrides are part of the
    component schema.
-   **Safe previews:** Never execute untrusted generated JavaScript in
    the main application origin.
-   **Incremental delivery:** Start with HTML and React exports; add
    other targets after the core model is stable.

## 3. Recommended technology stack

  -----------------------------------------------------------------------
  Area                    Technology              Responsibility
  ----------------------- ----------------------- -----------------------
  Web application         Next.js App Router      Pages, layouts and
                                                  frontend

  Language                TypeScript              Type safety

  Styling                 Tailwind CSS            Application styling

  UI primitives           shadcn/ui + Radix UI    Accessible application
                                                  controls

  Drag and drop           dnd-kit                 Canvas interactions

  Editor state            Zustand                 Selection, document
                                                  state and history

  Validation              Zod                     Runtime schema
                                                  validation

  Code editor             Monaco Editor           Generated-code
                                                  inspection

  Backend (later)         NestJS                  API, AI orchestration
                                                  and project services

  Database (later)        PostgreSQL + Prisma     Users, projects and
                                                  component documents

  Export                  JSZip                   Download component
                                                  files

  Testing                 Vitest + Playwright     Unit and end-to-end
                                                  tests

  Package manager         pnpm                    Monorepo-ready
                                                  dependency management
  -----------------------------------------------------------------------

### Architecture recommendation

Start with a Next.js application and keep the frontend modules cleanly
separated. The universal schema and generator packages should not depend
on Next.js UI components. This makes it possible to extract them into
workspace packages or a monorepo later.

Do not add NestJS, PostgreSQL, Redis or background workers before the
first frontend prototype needs them. Define service interfaces now;
introduce infrastructure when persistence, authentication, AI workloads
or export jobs require it.

## 4. Application routes

Recommended App Router routes:

  Route                     Purpose
  ------------------------- ----------------------------------
  `/`                       Marketing landing page
  `/login`                  Sign in
  `/register`               Create account
  `/dashboard`              Projects and recent activity
  `/projects/new`           Create a project
  `/projects/[projectId]`   Project overview
  `/editor/[componentId]`   Visual component editor
  `/templates`              Browse starter templates
  `/components`             Saved component library
  `/settings`               Account and application settings

Protect private routes with server-side session checks once
authentication is implemented. Do not rely only on hiding navigation
links.

## 5. Recommended folder structure

Use a feature-oriented structure. Keep route files thin and move
business logic into feature modules.

``` text
compoforge/
├── public/
│   ├── images/
│   ├── icons/
│   └── fonts/
│
├── src/
│   ├── app/
│   │   ├── (marketing)/
│   │   │   ├── page.tsx
│   │   │   └── layout.tsx
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── (workspace)/
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── projects/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [projectId]/page.tsx
│   │   │   ├── templates/page.tsx
│   │   │   ├── components/page.tsx
│   │   │   └── settings/page.tsx
│   │   ├── editor/
│   │   │   └── [componentId]/page.tsx
│   │   ├── api/
│   │   │   └── health/route.ts
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── not-found.tsx
│   │
│   ├── components/
│   │   ├── ui/                   # Shared UI primitives
│   │   ├── layout/               # Header, sidebar, navigation
│   │   └── feedback/             # Empty states, loaders, errors
│   │
│   ├── features/
│   │   ├── dashboard/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── services/
│   │   │   └── types/
│   │   ├── projects/
│   │   │   ├── components/
│   │   │   ├── services/
│   │   │   └── schemas/
│   │   ├── visual-editor/
│   │   │   ├── components/
│   │   │   │   ├── editor-shell.tsx
│   │   │   │   ├── editor-toolbar.tsx
│   │   │   │   ├── component-sidebar.tsx
│   │   │   │   ├── editor-canvas.tsx
│   │   │   │   ├── layers-panel.tsx
│   │   │   │   └── properties-panel.tsx
│   │   │   ├── canvas/
│   │   │   ├── hooks/
│   │   │   ├── store/
│   │   │   └── utils/
│   │   ├── ai-builder/
│   │   │   ├── components/
│   │   │   ├── prompts/
│   │   │   ├── services/
│   │   │   └── schemas/
│   │   ├── component-library/
│   │   │   ├── components/
│   │   │   ├── registry/
│   │   │   └── templates/
│   │   ├── responsive-editor/
│   │   │   ├── components/
│   │   │   ├── breakpoints/
│   │   │   └── utils/
│   │   ├── code-playground/
│   │   │   ├── components/
│   │   │   └── services/
│   │   └── export-manager/
│   │       ├── components/
│   │       ├── services/
│   │       └── utils/
│   │
│   ├── core/
│   │   ├── schema/
│   │   │   ├── component.schema.ts
│   │   │   ├── node.schema.ts
│   │   │   ├── tokens.schema.ts
│   │   │   └── schema-version.ts
│   │   ├── renderer/
│   │   │   ├── component-renderer.tsx
│   │   │   ├── component-registry.ts
│   │   │   └── style-resolver.ts
│   │   ├── editor/
│   │   │   ├── tree-operations.ts
│   │   │   ├── history.ts
│   │   │   └── commands.ts
│   │   ├── responsive/
│   │   │   ├── breakpoint-resolver.ts
│   │   │   └── responsive-styles.ts
│   │   └── generators/
│   │       ├── types.ts
│   │       ├── registry.ts
│   │       ├── intermediate-representation.ts
│   │       ├── html/
│   │       ├── react/
│   │       ├── vue/
│   │       ├── angular/
│   │       ├── shopify/
│   │       └── laravel/
│   │
│   ├── store/
│   │   ├── editor.store.ts
│   │   ├── project.store.ts
│   │   └── ui.store.ts
│   │
│   ├── hooks/
│   ├── lib/
│   │   ├── utils.ts
│   │   ├── constants.ts
│   │   └── env.ts
│   ├── services/
│   │   ├── api-client.ts
│   │   └── storage/
│   ├── types/
│   └── middleware.ts
│
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   └── fixtures/
│
├── docs/
│   ├── PRODUCT_REQUIREMENTS.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── COMPONENT_SCHEMA.md
│   ├── EDITOR_INTERACTIONS.md
│   ├── AI_BUILDER.md
│   ├── RESPONSIVE_ENGINE.md
│   ├── CODE_GENERATION.md
│   ├── SECURITY.md
│   └── TESTING.md
│
├── .env.example
├── .gitignore
├── components.json
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── pnpm-lock.yaml
├── postcss.config.mjs
├── tsconfig.json
└── README.md
```

### Folder ownership rules

-   `app/`: Routing, layouts, loading and error boundaries. Avoid
    putting complex editor logic here.
-   `components/ui/`: Generic reusable UI primitives only.
-   `features/`: Product-specific UI and workflows.
-   `core/schema/`: Framework-independent document types and validation.
-   `core/renderer/`: Converts a validated document into safe preview
    components.
-   `core/editor/`: Tree operations, commands and history.
-   `core/responsive/`: Breakpoint and style resolution.
-   `core/generators/`: Framework-specific output generation.
-   `store/`: Shared client state only when it genuinely needs to be
    shared.
-   `services/`: External API and persistence boundaries.
-   `tests/`: Tests and representative component fixtures.

Avoid creating a generic `helpers/` or `utils/` folder full of unrelated
functions. Keep utilities close to the feature that owns them unless
multiple features genuinely share them.

## 6. Universal component document

The component document is the contract between the AI builder, visual
editor, renderer and code generators.

A simplified TypeScript starting point:

``` ts
export type Framework =
  | "html"
  | "react"
  | "vue"
  | "angular"
  | "shopify"
  | "laravel";

export type Breakpoint = "desktop" | "tablet" | "mobile";

export interface ComponentNode {
  id: string;
  type: string;
  name?: string;
  props: Record<string, unknown>;
  styles: {
    base: Record<string, string | number>;
    responsive?: Partial<
      Record<Breakpoint, Record<string, string | number>>
    >;
  };
  children: ComponentNode[];
}

export interface ComponentDocument {
  id: string;
  schemaVersion: number;
  name: string;
  root: ComponentNode;
  createdAt?: string;
  updatedAt?: string;
}
```

This is an initial contract, not the final production schema. Add typed
props for supported node types, design tokens, assets, interactions,
accessibility metadata and component variants as those features are
implemented.

Use Zod to validate documents at runtime. Validate documents received
from AI, storage, imports and APIs. Do not trust TypeScript types alone
at runtime.

## 7. Visual editor design

Use a three-panel desktop editor:

### Left panel

-   Components
-   Layers
-   Templates
-   Assets

### Center panel

-   Editable canvas
-   Selection outline
-   Drop targets
-   Device preview
-   Zoom controls

### Right panel

-   Layout
-   Spacing
-   Typography
-   Colors and backgrounds
-   Borders and shadows
-   Responsive overrides
-   Advanced CSS controls

### Top toolbar

-   Undo and redo
-   Save status
-   Preview
-   Breakpoint selector
-   Framework selector
-   Copy code
-   Export

Start with a small, reliable component registry:

-   Section and container
-   Flex and grid
-   Heading and paragraph
-   Button and link
-   Image and icon
-   Card and badge
-   Divider
-   Input, textarea, checkbox and select

Use stable node IDs. Support adding, deleting, duplicating, reordering
and nesting nodes. Keep editor selection and drag state separate from
the persisted component document.

## 8. Responsive editing

Use a centralized responsive style resolver. Store base styles and
breakpoint-specific overrides in the document.

Initial configurable breakpoints can be:

  Preview     Initial width
  --------- ---------------
  Desktop            1440px
  Tablet              768px
  Mobile              375px

These are preview defaults, not universal CSS breakpoints. Allow users
to configure breakpoint values.

The style resolver should: 1. Read base styles. 2. Apply the active
breakpoint's overrides. 3. Resolve design-token references. 4. Produce
the styles used by the preview renderer and code generators.

Use CSS media queries in exported code. Avoid storing separate,
duplicated component trees for every viewport.

## 9. AI builder architecture

AI should generate or modify a validated component document, not
arbitrary executable application code.

Suggested workflow:

1.  User submits a prompt.
2.  Application validates prompt length and request limits.
3.  Prompt builder adds supported component types and schema
    instructions.
4.  AI provider returns structured data.
5.  Zod validates the result.
6.  Invalid output is rejected or repaired with bounded retries.
7.  Valid document opens in the visual editor.
8.  User edits and saves it.

Define a provider-independent service interface:

``` ts
export interface AIComponentService {
  generate(prompt: string): Promise<ComponentDocument>;

  modify(
    document: ComponentDocument,
    instruction: string
  ): Promise<ComponentDocument>;
}
```

For production, prefer targeted, validated patches for modifications
rather than replacing the entire document. Keep provider credentials on
the server. Add request limits, usage tracking, timeouts and safe error
handling.

## 10. Code generation architecture

Do not generate framework output directly from UI components. Use this
pipeline:

``` text
Component Document
       ↓
Schema Validation
       ↓
Intermediate Representation
       ↓
Framework Adapter
       ↓
Generated Files
       ↓
Formatting and Validation
       ↓
Copy / ZIP Export
```

Each adapter should implement a shared interface:

``` ts
export interface GeneratedFile {
  path: string;
  content: string;
  language: string;
}

export interface FrameworkGenerator {
  framework: Framework;

  generate(
    document: ComponentDocument
  ): Promise<GeneratedFile[]>;
}
```

Implement HTML and React first. Add Vue and Angular next, then Shopify
Liquid and Laravel Blade.

Maintain a compatibility matrix. If a feature cannot be represented by a
target framework, show a warning rather than silently generating
incorrect behavior.

## 11. State management

Use Zustand for editor state. Keep the saved document, selected node,
active breakpoint, selected framework, undo/redo history and dirty state
clearly separated.

Recommended editor actions:

-   `selectNode`
-   `insertNode`
-   `updateNode`
-   `removeNode`
-   `duplicateNode`
-   `moveNode`
-   `setBreakpoint`
-   `undo`
-   `redo`
-   `markSaved`

Update only the affected part of the document. Avoid rerendering the
entire canvas for every property change.

Autosave should be debounced and should show clear states: Saving, Saved
and Save failed. Add revision checks when server persistence is
introduced.

## 12. Security requirements

-   Validate every imported or AI-generated document.
-   Render only registered component types.
-   Never evaluate user-provided JavaScript in the main application.
-   Use a sandboxed iframe for untrusted previews.
-   Sanitize HTML and validate URLs.
-   Keep provider API keys server-side.
-   Enforce project ownership on every private API operation.
-   Validate uploaded file types and sizes.
-   Apply request limits to AI generation and exports.
-   Use secure authentication and session handling.

A sandboxed iframe must have a deliberately designed sandbox policy and
restrictive Content Security Policy. Do not assume that putting content
in an iframe automatically makes every execution path safe.

## 13. Development phases

### Phase 1 --- Foundation

-   Initialize Next.js with TypeScript and Tailwind CSS.
-   Configure linting, formatting and path aliases.
-   Create application layouts and navigation.
-   Build dashboard and project creation screens.
-   Establish design tokens and UI primitives.

**Completion:** The application runs, routes work and users can navigate
a realistic dashboard prototype.

### Phase 2 --- Schema and renderer

-   Define component document types.
-   Add Zod validation.
-   Implement stable node IDs and tree operations.
-   Build the component registry.
-   Build the preview renderer.

**Completion:** A fixture document renders correctly in the canvas.

### Phase 3 --- Visual editor

-   Build the three-panel editor.
-   Add drag-and-drop.
-   Add layers and selection.
-   Build the properties inspector.
-   Add undo and redo.

**Completion:** Users can create and modify a nested component without
manually editing JSON.

### Phase 4 --- Responsive engine

-   Add device preview controls.
-   Add breakpoint-specific properties.
-   Implement style resolution.
-   Verify responsive CSS output.

**Completion:** A component retains its responsive configuration when
saved and reopened.

### Phase 5 --- AI builder

-   Add prompt interface.
-   Implement provider abstraction.
-   Generate validated component documents.
-   Support schema-aware modification.
-   Add loading, failure and retry states.

**Completion:** AI-generated components open in the same visual editor
as manually created components.

### Phase 6 --- Code generation

-   Implement HTML/CSS/JS generator.
-   Implement React JSX/TSX generator.
-   Add generator tests and fixtures.
-   Add Vue and Angular.
-   Add Shopify and Laravel.

**Completion:** Each supported output compiles or passes its relevant
validation and renders as expected.

### Phase 7 --- Playground and exports

-   Integrate Monaco Editor.
-   Add framework and file tabs.
-   Add copy controls.
-   Add ZIP export.
-   Add component and starter-project export modes.

**Completion:** Users can inspect and download usable generated files.

### Phase 8 --- Production readiness

-   Add authentication and persistence.
-   Add project version history.
-   Add security checks.
-   Add performance monitoring.
-   Run cross-framework regression tests.
-   Deploy and monitor the application.

## 14. MVP scope

Keep the first release focused.

### Must have

-   Dashboard and project creation
-   Universal component schema
-   Visual drag-and-drop editor
-   Basic component registry
-   Property inspector
-   Desktop, tablet and mobile previews
-   HTML/CSS/JS generation
-   React JSX/TSX generation
-   Copy code and ZIP export
-   Save and reopen projects

### After MVP

-   AI text-to-component
-   AI component modification
-   Vue and Angular exports
-   Template library
-   Version history

### Later

-   Shopify and Laravel exports
-   Image-to-component generation
-   Team collaboration
-   Shared component libraries
-   Advanced design-system management

## 15. Coding standards

-   Use TypeScript strict mode.
-   Prefer small, focused components.
-   Keep server components as the default in Next.js.
-   Add `"use client"` only to interactive client-side boundaries.
-   Keep editor state in dedicated stores, not scattered across
    unrelated components.
-   Validate external data at runtime.
-   Keep framework generators independent of the UI.
-   Use accessible labels, keyboard support and focus states.
-   Add tests for schema changes and generator behavior.
-   Avoid `any`; use `unknown` and narrow types.
-   Never commit `.env` files or credentials.
-   Document significant architectural decisions.

## 16. Definition of done

A feature is complete only when:

-   Its expected behavior works.
-   Loading, empty and error states are handled.
-   Types and runtime validation are in place.
-   Relevant unit or integration tests pass.
-   Keyboard and accessibility basics are addressed.
-   No unrelated feature has regressed.
-   Documentation is updated where necessary.

For code generators, completion additionally requires generated output
to pass the target framework's compiler, validator or rendering test.

## 17. Suggested initial setup

Create the project with the current stable Next.js App Router and
TypeScript setup. For example:

``` bash
pnpm create next-app@latest compoforge \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --src-dir \
  --import-alias "@/*"

cd compoforge
```

Install initial dependencies:

``` bash
pnpm add zustand zod @dnd-kit/core @dnd-kit/sortable \
  @dnd-kit/utilities lucide-react clsx tailwind-merge

pnpm add jszip
pnpm add @monaco-editor/react
```

Initialize shadcn/ui using its current CLI instructions:

``` bash
pnpm dlx shadcn@latest init
```

Add only the UI components needed for the first screens. Confirm package
compatibility with the generated Next.js and Tailwind versions before
installing additional libraries.

Run the application:

``` bash
pnpm dev
```

## 18. First Codex CLI implementation instruction

Use this as the first implementation prompt after creating the
repository:

``` text
You are the senior frontend architect for CompoForge, an AI-assisted
visual website component builder.

The application uses Next.js App Router, TypeScript, Tailwind CSS,
Zustand and shadcn/ui.

TASK:
Initialize the frontend foundation and implement the initial
application shell.

REQUIREMENTS:
1. Inspect the existing repository before making changes.
2. Follow the documented feature-based folder structure.
3. Create the marketing, authentication and workspace route groups.
4. Build a professional dashboard shell with sidebar and top navigation.
5. Use reusable, accessible UI components.
6. Establish design tokens and consistent spacing and typography.
7. Use realistic sample project data; do not connect a database yet.
8. Keep business logic out of route page files.
9. Use server components by default and client components only
   where interaction requires them.
10. Do not implement the full visual editor or AI integration in
    this task.

QUALITY REQUIREMENTS:
- TypeScript strict mode.
- No unnecessary any types.
- Responsive layouts.
- Accessible controls and keyboard focus states.
- No broken routes or console errors.
- Run lint, type checking and available tests.

DELIVERABLES:
- Implemented application shell.
- Updated folder structure.
- README with setup instructions.
- Summary of files created and changed.
- Commands executed and their results.
- Any known limitations.

Do not silently skip requirements. If a dependency or requirement
is ambiguous, explain the issue before choosing an approach.
```

------------------------------------------------------------------------

## Final recommendation

Build CompoForge in this order:

**Universal schema → Component renderer → Visual editor → Responsive
engine → HTML/React generators → AI builder → Additional framework
exporters.**

This sequence gives you a working product foundation early and avoids
coupling your AI implementation to an unfinished editor.

The most important long-term asset will not be the visual editor itself.
It will be the universal component model and the reliable
framework-generation engine behind it.
