"use client";

import { useEffect, useMemo, useState } from "react";
import {
  generateComponent,
  generateStarter,
  type ExportMode,
  type GenerationResult,
} from "@/core/generators";
import type { ComponentDocument } from "@/core/schema/component.schema";
import type { Framework } from "@/core/schema/framework";

export type ExportState =
  | { status: "loading" }
  | { status: "ready"; result: GenerationResult }
  | { status: "error"; message: string };

interface Entry {
  key: string;
  state: Exclude<ExportState, { status: "loading" }>;
}

/**
 * Generates the export for a framework and mode. Results are keyed by the
 * selection and the document content, so a slow earlier request can never
 * replace the output the user is looking at.
 */
export function useGeneratedExport(
  document: ComponentDocument,
  framework: Framework,
  mode: ExportMode,
): { state: ExportState; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [entry, setEntry] = useState<Entry | null>(null);
  const serialized = useMemo(() => JSON.stringify(document), [document]);
  const key = `${framework}|${mode}|${attempt}|${serialized}`;

  useEffect(() => {
    let cancelled = false;
    const run =
      mode === "starter"
        ? generateStarter(document, framework)
        : generateComponent(document, framework);

    run.then(
      (result) => {
        if (!cancelled) setEntry({ key, state: { status: "ready", result } });
      },
      (error: unknown) => {
        if (cancelled) return;
        const message =
          error instanceof Error
            ? error.message
            : "Export failed unexpectedly.";
        setEntry({ key, state: { status: "error", message } });
      },
    );

    return () => {
      cancelled = true;
    };
    // `key` already captures `document` by value, so `document` is not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const state: ExportState =
    entry !== null && entry.key === key ? entry.state : { status: "loading" };

  return { state, retry: () => setAttempt((n) => n + 1) };
}
