import type { ComponentDocument } from "../schema/component.schema";
import { escapeMarkup } from "./escape";
import { formatSource } from "./format";
import { buildIR } from "./ir";
import { pascalCase } from "./naming";
import { jsonFile, readmeFile, starterTsconfig } from "./starter-files";
import type {
  FrameworkGenerator,
  GeneratedFile,
  GenerationResult,
} from "./types";
import { lucideAlias, writeJsxMarkup } from "./writers/jsx-markup";

function importLines(icons: readonly string[]): string {
  if (icons.length === 0) return "";
  const names = icons
    .map((icon) => `${pascalCase(icon)} as ${lucideAlias(icon)}`)
    .join(", ");
  return `import { ${names} } from "lucide-react";\n`;
}

export async function generateReactComponent(
  document: ComponentDocument,
): Promise<GenerationResult> {
  const ir = buildIR(document);
  const name = ir.pascalName;
  const source = `${importLines(ir.icons)}import "./${name}.css";

export default function ${name}() {
  return (
${writeJsxMarkup(ir.root, 2)}
  );
}
`;
  const tsx = await formatSource(source, "typescript", `${name}.tsx`);
  const css = await formatSource(ir.css, "css", `${name}.css`);
  const files: GeneratedFile[] = [
    { path: `${name}.tsx`, content: tsx, language: "tsx" },
    { path: `${name}.css`, content: css, language: "css" },
  ];
  return {
    framework: "react",
    mode: "component",
    files,
    warnings: ir.warnings,
  };
}

/** Vite + React starter that renders the component. */
export async function generateReactStarter(
  document: ComponentDocument,
): Promise<GenerationResult> {
  const component = await generateReactComponent(document);
  const ir = buildIR(document);
  const name = ir.pascalName;

  const indexHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeMarkup(ir.name)}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;
  const main = `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import ${name} from "./${name}";

const container = document.getElementById("root");
if (!container) throw new Error("Missing #root element.");

createRoot(container).render(
  <StrictMode>
    <${name} />
  </StrictMode>,
);
`;
  const viteConfig = `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({ plugins: [react()] });
`;

  const files: GeneratedFile[] = [
    jsonFile("package.json", {
      name: ir.slug,
      private: true,
      version: "0.1.0",
      type: "module",
      scripts: { dev: "vite", build: "vite build", preview: "vite preview" },
      dependencies: {
        react: "^19.0.0",
        "react-dom": "^19.0.0",
        "lucide-react": "^1.88.0",
      },
      devDependencies: {
        vite: "^7.0.0",
        "@vitejs/plugin-react": "^5.0.0",
        typescript: "^5.9.0",
        "@types/react": "^19.0.0",
        "@types/react-dom": "^19.0.0",
      },
    }),
    readmeFile(ir.name, "npm install\nnpm run dev"),
    starterTsconfig("react"),
    { path: "index.html", content: indexHtml, language: "html" },
    {
      path: "vite.config.ts",
      content: await formatSource(viteConfig, "typescript", "vite.config.ts"),
      language: "tsx",
    },
    {
      path: "src/main.tsx",
      content: await formatSource(main, "typescript", "src/main.tsx"),
      language: "tsx",
    },
    ...component.files.map((file) => ({ ...file, path: `src/${file.path}` })),
  ];

  return {
    framework: "react",
    mode: "starter",
    files,
    warnings: component.warnings,
  };
}

export const reactGenerator: FrameworkGenerator = {
  framework: "react",
  starter: true,
  generate: generateReactComponent,
  generateStarter: generateReactStarter,
};
