import type { ComponentDocument } from "../schema/component.schema";
import { escapeMarkup } from "./escape";
import { formatSource } from "./format";
import { buildIR } from "./ir";
import { jsonFile, readmeFile, starterTsconfig } from "./starter-files";
import type {
  FrameworkGenerator,
  GeneratedFile,
  GenerationResult,
} from "./types";
import { writeHtmlMarkup } from "./writers/html-markup";

/** A single-file component: template markup plus its (global) stylesheet. */
export async function generateVueComponent(
  document: ComponentDocument,
): Promise<GenerationResult> {
  const ir = buildIR(document);
  const name = ir.pascalName;
  const source = `<template>
${writeHtmlMarkup(ir.root, 1)}
</template>

<style>
${ir.css}</style>
`;
  const sfc = await formatSource(source, "vue", `${name}.vue`);
  return {
    framework: "vue",
    mode: "component",
    files: [{ path: `${name}.vue`, content: sfc, language: "vue" }],
    warnings: ir.warnings,
  };
}

/** Vite + Vue starter that mounts the component. */
export async function generateVueStarter(
  document: ComponentDocument,
): Promise<GenerationResult> {
  const component = await generateVueComponent(document);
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
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
`;
  const main = `import { createApp } from "vue";
import ${name} from "./${name}.vue";

createApp(${name}).mount("#app");
`;
  const viteConfig = `import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({ plugins: [vue()] });
`;

  const files: GeneratedFile[] = [
    jsonFile("package.json", {
      name: ir.slug,
      private: true,
      version: "0.1.0",
      type: "module",
      scripts: { dev: "vite", build: "vite build", preview: "vite preview" },
      dependencies: { vue: "^3.5.0" },
      devDependencies: {
        vite: "^7.0.0",
        "@vitejs/plugin-vue": "^5.0.0",
        typescript: "^5.9.0",
      },
    }),
    readmeFile(ir.name, "npm install\nnpm run dev"),
    starterTsconfig("vue"),
    {
      path: "src/shims-vue.d.ts",
      content: `declare module "*.vue" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent<object, object, unknown>;
  export default component;
}
`,
      language: "typescript",
    },
    { path: "index.html", content: indexHtml, language: "html" },
    {
      path: "vite.config.ts",
      content: await formatSource(viteConfig, "typescript", "vite.config.ts"),
      language: "tsx",
    },
    {
      path: "src/main.ts",
      content: await formatSource(main, "typescript", "src/main.ts"),
      language: "tsx",
    },
    ...component.files.map((file) => ({ ...file, path: `src/${file.path}` })),
  ];

  return {
    framework: "vue",
    mode: "starter",
    files,
    warnings: component.warnings,
  };
}

export const vueGenerator: FrameworkGenerator = {
  framework: "vue",
  starter: true,
  generate: generateVueComponent,
  generateStarter: generateVueStarter,
};
