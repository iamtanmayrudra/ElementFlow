import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { coverageDocument } from "../fixtures/coverage-document";
import {
  EXPORT_CAPABILITIES,
  GenerationError,
  generateComponent,
  generateStarter,
  type GeneratedFile,
  type GenerationResult,
} from "@/core/generators";
import { formatSource } from "@/core/generators/format";
import { pascalCase, slugify } from "@/core/generators/naming";
import { FRAMEWORKS } from "@/core/schema/framework";

const doc = coverageDocument();
const PASCAL = "PricingCoverage";
const SLUG = "pricing-coverage";

function file(result: GenerationResult, path: string): string {
  const found = result.files.find((f) => f.path === path);
  if (!found) {
    throw new Error(
      `Missing ${path}; got ${result.files.map((f) => f.path).join(", ")}`,
    );
  }
  return found.content;
}

/**
 * Checks that tags in markup open and close in order. Void and self-closing
 * elements are skipped. Works for HTML, Vue templates, Liquid and Blade output.
 */
const VOID = new Set(["img", "hr", "input", "br", "meta", "link"]);
function assertBalancedMarkup(markup: string) {
  const stack: string[] = [];
  const tag = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*?)(\/?)>/g;
  for (const match of markup.matchAll(tag)) {
    const [, closing, name, , selfClosing] = match;
    const lower = name.toLowerCase();
    if (closing) {
      expect(stack.pop(), `closing </${lower}>`).toBe(lower);
    } else if (!selfClosing && !VOID.has(lower)) {
      stack.push(lower);
    }
  }
  expect(stack, "unclosed tags").toEqual([]);
}

/** Type-checks a generated TSX file against the repo's React and lucide types. */
function typeCheckTsx(source: string, fileName: string): string[] {
  const virtual = path.resolve(process.cwd(), "__generated__", fileName);
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
  };
  const host = ts.createCompilerHost(options);
  const getSourceFile = host.getSourceFile;
  const fileExists = host.fileExists;
  const readFile = host.readFile;
  host.fileExists = (name) => name === virtual || fileExists(name);
  host.readFile = (name) => (name === virtual ? source : readFile(name));
  host.getSourceFile = (name, languageVersion, onError, shouldCreate) =>
    name === virtual
      ? ts.createSourceFile(
          name,
          source,
          languageVersion,
          true,
          ts.ScriptKind.TSX,
        )
      : getSourceFile(name, languageVersion, onError, shouldCreate);

  const program = ts.createProgram([virtual], options, host);
  return ts
    .getPreEmitDiagnostics(program)
    .filter((d) => d.file?.fileName === virtual)
    .map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
}

describe("naming", () => {
  it("slugifies names safely", () => {
    expect(slugify("Pricing Coverage!")).toBe(SLUG);
    expect(slugify("   ")).toBe("component");
    expect(slugify("2 column layout")).toBe("c-2-column-layout");
  });

  it("produces PascalCase identifiers", () => {
    expect(pascalCase("pricing coverage")).toBe(PASCAL);
    expect(pascalCase("***")).toBe("CompoForgeComponent");
    expect(pascalCase("3d card")).toBe("C3dCard");
  });
});

describe("generator outputs", () => {
  it("covers every framework with component exports", () => {
    expect(EXPORT_CAPABILITIES.map((c) => c.framework)).toEqual([
      ...FRAMEWORKS,
    ]);
    expect(EXPORT_CAPABILITIES.every((c) => c.component)).toBe(true);
  });

  it("writes the expected file set for each framework", async () => {
    const expected: Record<string, string[]> = {
      html: ["component.html", "component.css"],
      react: [`${PASCAL}.tsx`, `${PASCAL}.css`],
      vue: [`${PASCAL}.vue`],
      angular: [`${SLUG}.component.ts`],
      shopify: [`sections/compoforge-${SLUG}.liquid`],
      laravel: [`resources/views/components/${SLUG}.blade.php`],
    };
    for (const [framework, paths] of Object.entries(expected)) {
      const result = await generateComponent(doc, framework as never);
      expect(result.files.map((f) => f.path)).toEqual(paths);
      expect(result.mode).toBe("component");
    }
  });

  it("is deterministic", async () => {
    const first = await generateComponent(doc, "react");
    const second = await generateComponent(doc, "react");
    expect(second).toEqual(first);
  });

  it("resolves design tokens and emits the tablet override", async () => {
    const css = file(await generateComponent(doc, "html"), "component.css");
    expect(css).not.toContain("token(");
    expect(css).toContain("#4f46e5");
    expect(css).toContain("@media (max-width: 768px)");
    expect(css).toContain("@media (max-width: 375px)");
  });

  it("writes a control style for form fields", async () => {
    const css = file(await generateComponent(doc, "html"), "component.css");
    expect(css).toContain("-control");
    expect(css).toContain("border-radius: 6px;");
  });
});

describe("escaping", () => {
  it("escapes markup-significant text in HTML and Blade output", async () => {
    const html = file(await generateComponent(doc, "html"), "component.html");
    expect(html).toContain("&#123;agencies&#125;");
    expect(html).toContain("&#64;home");
    expect(html).not.toContain("{agencies}");
    expect(html).not.toContain("<b>");

    const blade = file(
      await generateComponent(doc, "laravel"),
      `resources/views/components/${SLUG}.blade.php`,
    );
    expect(blade).not.toContain("{agencies}");
    expect(blade).toContain("&#123;");
  });

  it("uses JSON string literals for text in React", async () => {
    const tsx = file(await generateComponent(doc, "react"), `${PASCAL}.tsx`);
    // Prettier may choose either quote style for a JSX string literal; the text must survive intact.
    expect(tsx).toContain(
      `Simple, honest & transparent {agencies} @home "quoted" <b>`,
    );
    expect(tsx).not.toContain("dangerouslySetInnerHTML");
  });

  it("escapes template literals in Angular output", async () => {
    const ts = file(
      await generateComponent(doc, "angular"),
      `${SLUG}.component.ts`,
    );
    expect(ts).not.toContain("${");
    expect(ts).toContain('selector: "cf-pricing-coverage"');
  });
});

describe("compatibility warnings", () => {
  it("warns that interactive controls have no generated behaviour", async () => {
    const result = await generateComponent(doc, "html");
    expect(result.warnings.map((w) => w.code)).toContain("no-behaviour");
  });

  it("warns about the lack of theme settings in Shopify", async () => {
    const result = await generateComponent(doc, "shopify");
    expect(result.warnings.map((w) => w.code)).toContain("shopify-static");
  });

  it("keeps the rel attribute on new-tab links", async () => {
    const html = file(await generateComponent(doc, "html"), "component.html");
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });
});

describe("structure and syntax", () => {
  it("produces balanced markup for every markup-based target", async () => {
    const html = file(await generateComponent(doc, "html"), "component.html");
    assertBalancedMarkup(html);

    const vue = file(await generateComponent(doc, "vue"), `${PASCAL}.vue`);
    assertBalancedMarkup(
      vue.slice(vue.indexOf("<template>"), vue.indexOf("</template>") + 11),
    );

    const shopify = file(
      await generateComponent(doc, "shopify"),
      `sections/compoforge-${SLUG}.liquid`,
    );
    assertBalancedMarkup(shopify.replace(/{%[\s\S]*?%}/g, ""));

    const blade = file(
      await generateComponent(doc, "laravel"),
      `resources/views/components/${SLUG}.blade.php`,
    );
    assertBalancedMarkup(
      blade.replace(/@verbatim|@endverbatim|{{--[\s\S]*?--}}/g, ""),
    );
  });

  it("writes a valid Shopify schema block", async () => {
    const liquid = file(
      await generateComponent(doc, "shopify"),
      `sections/compoforge-${SLUG}.liquid`,
    );
    const match = /{% schema %}\n([\s\S]*?)\n{% endschema %}/.exec(liquid);
    expect(match).not.toBeNull();
    const schema = JSON.parse(match![1]) as {
      name: string;
      settings: unknown[];
    };
    expect(schema.name).toBe("Pricing Coverage");
    expect(schema.settings).toEqual([]);
    expect(liquid).toContain("{% stylesheet %}");
    expect(liquid).toContain("{% endstylesheet %}");
  });

  it("writes a React component that type-checks with the repo's types", async () => {
    const result = await generateComponent(doc, "react");
    const tsx = file(result, `${PASCAL}.tsx`);
    const errors = typeCheckTsx(tsx, `${PASCAL}.tsx`);
    expect(errors).toEqual([]);
    expect(tsx).toContain(
      'import { Check as LucideCheck, Zap as LucideZap } from "lucide-react";',
    );
    expect(tsx).toContain('aria-label={"Fast"}');
    // Type-checking against the repo's React and lucide types takes several seconds.
  }, 30_000);

  it("generates Angular TypeScript that parses", async () => {
    const ts = file(
      await generateComponent(doc, "angular"),
      `${SLUG}.component.ts`,
    );
    expect(ts).toContain(`export class ${PASCAL}Component {}`);
    await expect(formatSource(ts, "typescript", "x.ts")).resolves.toContain(
      "class",
    );
  });
});

describe("starter projects", () => {
  it("supports HTML, React and Vue starters", async () => {
    const html = await generateStarter(doc, "html");
    expect(html.files.map((f) => f.path)).toEqual(["index.html", "styles.css"]);
    expect(file(html, "index.html")).toContain(
      '<link rel="stylesheet" href="styles.css" />',
    );

    const react = await generateStarter(doc, "react");
    const paths = react.files.map((f) => f.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        "package.json",
        "tsconfig.json",
        "index.html",
        "vite.config.ts",
        "src/main.tsx",
        `src/${PASCAL}.tsx`,
        `src/${PASCAL}.css`,
      ]),
    );
    expect(() => JSON.parse(file(react, "package.json"))).not.toThrow();

    const vue = await generateStarter(doc, "vue");
    expect(vue.files.map((f) => f.path)).toEqual(
      expect.arrayContaining([
        "src/main.ts",
        `src/${PASCAL}.vue`,
        "src/shims-vue.d.ts",
      ]),
    );
  });

  it("rejects starters for targets that do not have one yet", async () => {
    await expect(generateStarter(doc, "angular")).rejects.toBeInstanceOf(
      GenerationError,
    );
    await expect(generateStarter(doc, "shopify")).rejects.toMatchObject({
      code: "unsupported",
    });
  });
});

describe("validation", () => {
  it("rejects output that is not valid for its language", async () => {
    await expect(
      formatSource("const = ;", "typescript", "bad.ts"),
    ).rejects.toMatchObject({
      code: "invalid-output",
    });
  });

  it("only returns files with the expected shape", async () => {
    const result = await generateComponent(doc, "vue");
    for (const f of result.files as GeneratedFile[]) {
      expect(f.path).not.toMatch(/^\/|\\/);
      expect(f.content.length).toBeGreaterThan(0);
    }
  });
});
