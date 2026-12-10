# Responsive engine (Phase 4)

Code: `src/core/responsive/` (framework-independent), plus the editor UI in `src/features/visual-editor/`.

## Model

A document stores **one** component tree. Each node has base styles (desktop) and optional overrides for `tablet` and `mobile`. There are no per-viewport copies of the tree.

```jsonc
{
  "breakpoints": { "desktop": 1440, "tablet": 768, "mobile": 375 },
  "root": {
    "styles": {
      "base": { "gap": 32 },
      "responsive": { "tablet": { "gap": 16 }, "mobile": { "gap": 8 } }
    }
  }
}
```

Widths are configurable per document (desktop > tablet > mobile; desktop 320–4000, others 200–4000). They are preview widths **and** the `max-width` values used in generated CSS.

## Cascade

Desktop-first, like stacked `max-width` media queries:

| Viewport | Layers applied (later wins) |
| --- | --- |
| desktop | base |
| tablet | base → tablet |
| mobile | base → tablet → mobile |

`breakpoint-resolver.ts` defines the cascade, `responsive-styles.ts` merges the layers and counts overrides, and `renderer/style-resolver.ts` then resolves `token(group.name)` references. The editor preview and the CSS generator both use this model.

## CSS output

`generateResponsiveCss(document)` (`responsive-css.ts`) returns:

```css
.cf-hero-root { display: flex; gap: 32px; }

@media (max-width: 768px) {
  .cf-hero-root { gap: 16px; }
}

@media (max-width: 375px) {
  .cf-hero-root { gap: 8px; }
}
```

- One class per node: `cf-<node id>` (ids are limited to `[A-Za-z0-9_-]`).
- Token references are resolved to values; numbers get `px` except for unitless properties (`opacity`, `lineHeight`, `fontWeight`, `zIndex`, `flex*`, `aspectRatio`).
- Empty rules and empty media queries are omitted. Tablet is emitted before mobile so the narrower query wins.
- Values are re-checked with `isSafeStyleValue` before they reach the output.

## Verification

`tests/unit/responsive-css.test.ts` checks the exact output and runs a **parity test**: for each sample document and a synthetic one, at each breakpoint's width, it evaluates the generated CSS (applying only the media queries that match that width) and compares every node's declarations with what the preview resolver produces. If the two ever disagree, the test fails.

## Editor support

- **Preview** — Desktop / Tablet / Mobile buttons. The frame is rendered at the breakpoint's real width; when the canvas is narrower it is scaled down to fit (shown as “1440px shown at 57%”), so wrapping and grids match what that device would show.
- **Width** — the number field next to the breakpoint buttons edits the active breakpoint's width (undoable, validated).
- **Overrides** — with Tablet or Mobile active, style edits are stored as overrides. Overridden fields carry a dot, the inspector shows the override count with **Clear all**, and Layers rows show a tablet/mobile icon when the node has overrides. Clearing a field makes it inherit again.
- **Responsive CSS** — a collapsible panel under the canvas shows the generated CSS with a Copy button.

## Limits

- Only `tablet` and `mobile` override layers exist; there are no custom or additional breakpoints.
- Content (props such as text) is not responsive; only styles are.
- The fit-to-width preview uses CSS `zoom`, which needs a current Chromium, Safari or Firefox 126+.
- Exporting this CSS into HTML/React/Vue/etc. is Phase 6.
