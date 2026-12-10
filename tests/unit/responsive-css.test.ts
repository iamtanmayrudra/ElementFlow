import { describe, expect, it } from "vitest";
import { createNode } from "@/core/editor/node-factory";
import { resolveNodeStyle } from "@/core/renderer/style-resolver";
import {
  generateResponsiveCss,
  nodeClassName,
} from "@/core/responsive/responsive-css";
import {
  countOverrides,
  overriddenBreakpoints,
} from "@/core/responsive/responsive-styles";
import { BREAKPOINTS } from "@/core/schema/breakpoint";
import {
  parseComponentDocument,
  type ComponentDocument,
} from "@/core/schema/component.schema";
import type { ComponentNode } from "@/core/schema/node.schema";
import { designTokensSchema } from "@/core/schema/tokens.schema";
import { SAMPLE_DOCUMENTS } from "@/features/component-library/templates/sample-documents";

function documentWith(root: ComponentNode): ComponentDocument {
  return {
    id: "doc",
    schemaVersion: 1,
    name: "Doc",
    root,
    tokens: designTokensSchema.parse({ colors: { primary: "#4f46e5" } }),
    breakpoints: { desktop: 1440, tablet: 768, mobile: 375 },
  } as ComponentDocument;
}

function box(
  id: string,
  styles: ComponentNode["styles"],
  children: ComponentNode[] = [],
): ComponentNode {
  return { ...createNode("container", { id }), styles, children };
}

describe("generateResponsiveCss", () => {
  it("emits base rules, then media queries from widest to narrowest", () => {
    const css = generateResponsiveCss(
      documentWith(
        box("a", {
          base: { display: "flex", gap: 24, color: "token(colors.primary)" },
          responsive: {
            mobile: { flexDirection: "column" },
            tablet: { gap: 16 },
          },
        }),
      ),
    );

    expect(css).toBe(
      [
        ".cf-a {",
        "  display: flex;",
        "  gap: 24px;",
        "  color: #4f46e5;",
        "}",
        "",
        "@media (max-width: 768px) {",
        "  .cf-a {",
        "    gap: 16px;",
        "  }",
        "}",
        "",
        "@media (max-width: 375px) {",
        "  .cf-a {",
        "    flex-direction: column;",
        "  }",
        "}",
        "",
      ].join("\n"),
    );
  });

  it("uses the document's configured breakpoint widths", () => {
    const doc = documentWith(
      box("a", { base: {}, responsive: { tablet: { gap: 8 } } }),
    );
    const css = generateResponsiveCss({
      ...doc,
      breakpoints: { desktop: 1280, tablet: 900, mobile: 500 },
    });
    expect(css).toContain("@media (max-width: 900px)");
  });

  it("omits empty rules and media queries", () => {
    const doc = documentWith(
      box("a", { base: {} }, [box("b", { base: { padding: 0 } })]),
    );
    expect(generateResponsiveCss(doc)).toBe(".cf-b {\n  padding: 0;\n}\n");
    expect(generateResponsiveCss(documentWith(box("a", { base: {} })))).toBe(
      "",
    );
  });

  it("keeps unitless numbers unitless", () => {
    const css = generateResponsiveCss(
      documentWith(
        box("a", { base: { opacity: 0.5, lineHeight: 1.6, fontWeight: 600 } }),
      ),
    );
    expect(css).toContain("opacity: 0.5;");
    expect(css).toContain("line-height: 1.6;");
    expect(css).toContain("font-weight: 600;");
  });

  it("never emits an unsafe value, even from a hand-built document", () => {
    const doc = documentWith(
      box("a", {
        base: { color: "red; } body { display: none", width: "10px" },
      }),
    );
    const css = generateResponsiveCss(doc);
    expect(css).not.toContain("body");
    expect(css).toContain("width: 10px;");
  });

  it("names classes after node ids", () => {
    expect(nodeClassName("hero-copy")).toBe("cf-hero-copy");
  });
});

describe("override helpers", () => {
  const styles: ComponentNode["styles"] = {
    base: { gap: 8 },
    responsive: { mobile: { gap: 4, padding: 2 } },
  };
  it("counts overrides per breakpoint", () => {
    expect(countOverrides(styles, "desktop")).toBe(0);
    expect(countOverrides(styles, "tablet")).toBe(0);
    expect(countOverrides(styles, "mobile")).toBe(2);
  });
  it("lists breakpoints that carry overrides", () => {
    expect(overriddenBreakpoints(styles)).toEqual(["mobile"]);
    expect(overriddenBreakpoints({ base: {} })).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Parity: the CSS a browser would apply at a viewport must equal what the
// editor preview resolves for that breakpoint.
// ---------------------------------------------------------------------------

type Declarations = Record<string, string>;

const MEDIA_PATTERN = /@media \(max-width: (\d+)px\) \{([\s\S]*?)\n\}/g;
const RULE_PATTERN = /(\.cf-[A-Za-z0-9_-]+) \{([^}]*)\}/g;

/** Minimal reader for the generator's own output format. */
function evaluateCss(css: string, viewportWidth: number) {
  const result = new Map<string, Declarations>();
  const apply = (selector: string, body: string) => {
    const id = selector.replace(/^\.cf-/, "");
    const target = result.get(id) ?? {};
    for (const [, property, value] of body.matchAll(/([a-z-]+): ([^;]+);/g)) {
      target[property] = value;
    }
    result.set(id, target);
  };

  for (const [, selector, body] of css
    .replace(MEDIA_PATTERN, "")
    .matchAll(RULE_PATTERN)) {
    apply(selector, body);
  }
  // Media queries are written in cascade order, so applying them in source
  // order reproduces the browser's behaviour.
  for (const [, max, inner] of css.matchAll(MEDIA_PATTERN)) {
    if (viewportWidth > Number(max)) continue;
    for (const [, selector, body] of inner.matchAll(RULE_PATTERN)) {
      apply(selector, body);
    }
  }
  return result;
}

const UNITLESS = new Set([
  "z-index",
  "flex",
  "flex-grow",
  "flex-shrink",
  "aspect-ratio",
  "font-weight",
  "line-height",
  "opacity",
]);

function normalise(style: object): Declarations {
  const out: Declarations = {};
  for (const [property, value] of Object.entries(style)) {
    const name = property.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    out[name] =
      typeof value === "number" && !UNITLESS.has(name) && value !== 0
        ? `${value}px`
        : String(value);
  }
  return out;
}

function allNodes(root: ComponentNode): ComponentNode[] {
  return [root, ...root.children.flatMap(allNodes)];
}

describe("CSS output matches the preview resolver", () => {
  const withOverrides: ComponentDocument = documentWith(
    box("root", { base: { display: "flex", gap: 32 } }, [
      box("card", {
        base: { padding: 24, color: "token(colors.primary)", opacity: 1 },
        responsive: {
          tablet: { padding: 16, gap: 12 },
          mobile: { padding: 8, opacity: 0.8 },
        },
      }),
      box("only-mobile", {
        base: { fontSize: "20px" },
        responsive: { mobile: { fontSize: "14px" } },
      }),
    ]),
  );

  for (const doc of [withOverrides, ...SAMPLE_DOCUMENTS]) {
    for (const breakpoint of BREAKPOINTS) {
      it(`${doc.id} @ ${breakpoint}`, () => {
        expect(parseComponentDocument(doc).success).toBe(true);

        const css = generateResponsiveCss(doc);
        const fromCss = evaluateCss(css, doc.breakpoints[breakpoint]);

        for (const node of allNodes(doc.root)) {
          const expected = normalise(
            resolveNodeStyle(node, breakpoint, doc.tokens),
          );
          expect(fromCss.get(node.id) ?? {}, `node ${node.id}`).toEqual(
            expected,
          );
        }
      });
    }
  }

  it("sample documents exercise overrides", () => {
    const withAny = SAMPLE_DOCUMENTS.some((doc) =>
      allNodes(doc.root).some(
        (n) => overriddenBreakpoints(n.styles).length > 0,
      ),
    );
    expect(withAny).toBe(true);
  });
});
