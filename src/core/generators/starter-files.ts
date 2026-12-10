import type { GeneratedFile } from "./types";

/** A JSON file, serialised deterministically (formatting is not run on JSON). */
export function jsonFile(path: string, value: unknown): GeneratedFile {
  return {
    path,
    content: `${JSON.stringify(value, null, 2)}\n`,
    language: "json",
  };
}

export function readmeFile(title: string, commands: string): GeneratedFile {
  const content = `# ${title}

Exported from CompoForge.

\`\`\`sh
${commands}
\`\`\`
`;
  return { path: "README.md", content, language: "markdown" };
}

/** Strict TypeScript settings for a Vite-based starter. */
export function starterTsconfig(kind: "react" | "vue"): GeneratedFile {
  const jsx = kind === "react" ? "react-jsx" : undefined;
  return jsonFile("tsconfig.json", {
    compilerOptions: {
      target: "ES2022",
      lib: ["ES2022", "DOM", "DOM.Iterable"],
      module: "ESNext",
      moduleResolution: "bundler",
      ...(jsx ? { jsx } : {}),
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      isolatedModules: true,
    },
    include: ["src", "vite.config.ts"],
  });
}
