"use client";

import Editor from "@monaco-editor/react";
import type { GeneratedFile } from "@/core/generators";

/** Monaco has no Vue, Liquid or Blade grammars; the closest built-in is used. */
const MONACO_LANGUAGE: Record<GeneratedFile["language"], string> = {
  html: "html",
  css: "css",
  typescript: "typescript",
  tsx: "typescript",
  vue: "html",
  liquid: "html",
  php: "php",
  json: "json",
  markdown: "markdown",
};

interface CodeEditorProps {
  path: string;
  language: GeneratedFile["language"];
  value: string;
}

/** Read-only code view. Each file gets its own model, so scroll and undo are per file. */
export default function CodeEditor({ path, language, value }: CodeEditorProps) {
  return (
    <Editor
      path={path}
      language={MONACO_LANGUAGE[language]}
      value={value}
      theme="vs-dark"
      height="100%"
      options={{
        readOnly: true,
        domReadOnly: true,
        minimap: { enabled: false },
        wordWrap: "on",
        fontSize: 13,
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 2,
        renderWhitespace: "selection",
      }}
      loading={
        <div
          role="status"
          className="flex h-full items-center justify-center text-sm text-muted-foreground"
        >
          Loading code view…
        </div>
      }
    />
  );
}
