# Code generation

CompoForge turns a component document into source files for six targets. The
generators live in `src/core/generators/` and have no React or browser
dependencies, so they run in Node tests and in the browser.

## Pipeline

1. **Validate**: the document is parsed with `parseComponentDocument` (Zod).
2. **IR**: `buildIR` turns the tree into an element list, token-resolved CSS,
   icon references and warnings.
3. **Write**: a framework writer emits markup or source text.
4. **Format**: Prettier parses and formats each file. A file that does not
   parse fails with `GenerationError("invalid-output")`, so broken output is
   never shown.

## Targets

| Framework | Component | Starter project | Files |
|---|---|---|---|
| HTML / CSS | yes | yes | `component.html`, `component.css`; `index.html`, `styles.css` |
| React (TSX) | yes | yes (Vite) | `<Name>.tsx`, `<Name>.css`; full Vite project |
| Vue (SFC) | yes | yes (Vite) | `<Name>.vue`; full Vite project |
| Angular | yes | no | `<slug>.component.ts` (standalone) |
| Shopify | yes | no | `sections/compoforge-<slug>.liquid` |
| Laravel Blade | yes | no | `resources/views/components/<slug>.blade.php` |

`EXPORT_CAPABILITIES` in `index.ts` is the single source of truth for this
table. The playground disables the starter option where it is not available,
and `generateStarter` rejects with `GenerationError("unsupported")` for those
targets.

## Warnings

Warnings describe behaviour the target cannot express faithfully. They are
shown beside the output, never hidden.

| Code | Meaning |
|---|---|
| `no-behaviour` | Interactive nodes (buttons, links, forms) are exported without behaviour. |
| `link-disabled` | A link was rendered without an `href`. |
| `image-disabled` | An image source was not usable and was omitted. |
| `shopify-static` | Shopify section has no settings, so content is fixed in the theme editor. |
| `name-truncated` | Shopify section names are capped at 25 characters. |

## Escaping

- Text and attribute values pass through `escapeMarkup`, which emits numeric
  character references for `& < > " ' \` { } @`. This keeps the output valid
  in HTML, JSX, Vue, Angular templates and Blade (`{{`, `@`) without per-target
  rules.
- JavaScript string literals use `JSON.stringify` (`jsStringLiteral`).
- Template literals use `escapeTemplateLiteral`.

## Naming

- `slugify`: lowercase, hyphen-separated, at most 40 characters, `c-` prefix
  when the result starts with a digit, `component` when empty.
- `pascalCase`: component identifiers, `C` prefix for a leading digit,
  `CompoForgeComponent` when empty.

## Verification

`tests/unit/generators.test.ts` covers:

- file sets and paths per framework, and determinism across runs;
- token resolution and tablet/mobile `max-width` media queries;
- escaping in HTML, Blade, React and Angular;
- React output type-checked with the TypeScript compiler API against the
  repo's React and lucide-react types;
- Angular output parsed with the TypeScript parser;
- Shopify schema JSON;
- starter file sets, and rejection of unsupported starters.

`tests/unit/export-archive.test.ts` checks that the ZIP contains exactly the
generated paths.

## Limits

- Shopify, Laravel and Angular output is checked for structure and syntax
  only. It has not been run against the Shopify CLI, a Laravel app or an
  Angular build.
- Starter package versions (Vite, Vue, React, lucide-react) are pinned in
  `react.ts` and `vue.ts` but have not been installed and built in CI.
