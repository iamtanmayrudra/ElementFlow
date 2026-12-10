"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  Copy,
  Download,
  History,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  EXPORT_CAPABILITIES,
  type ExportMode,
  type GeneratedFile,
} from "@/core/generators";
import type { ComponentDocument } from "@/core/schema/component.schema";
import {
  FRAMEWORKS,
  FRAMEWORK_LABELS,
  type Framework,
} from "@/core/schema/framework";
import { cn } from "@/lib/utils";
import { useGeneratedExport } from "../hooks/use-generated-export";
import { archiveFileName, buildArchive } from "../services/archive";

const CodeEditor = dynamic(() => import("./code-editor"), {
  ssr: false,
  loading: () => (
    <div
      role="status"
      className="flex h-full items-center justify-center text-sm text-muted-foreground"
    >
      Loading code view…
    </div>
  ),
});

const MODES: readonly { mode: ExportMode; label: string; hint: string }[] = [
  {
    mode: "component",
    label: "Component",
    hint: "Files to add to an existing project",
  },
  {
    mode: "starter",
    label: "Starter project",
    hint: "A runnable project with tooling",
  },
];

interface ExportPlaygroundProps {
  source: ComponentDocument;
}

function starterAvailable(framework: Framework): boolean {
  return (
    EXPORT_CAPABILITIES.find((c) => c.framework === framework)?.starter ?? false
  );
}

/** A titled group in the options rail. */
function RailSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="rounded-lg border bg-surface p-3"
    >
      <h2
        id={id}
        className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

function FrameworkTabs({
  value,
  onChange,
}: {
  value: Framework;
  onChange: (framework: Framework) => void;
}) {
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = FRAMEWORKS.length - 1;
    let next: number;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowRight":
        next = index === last ? 0 : index + 1;
        break;
      case "ArrowUp":
      case "ArrowLeft":
        next = index === 0 ? last : index - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    const framework = FRAMEWORKS[next];
    onChange(framework);
    document.getElementById(`export-tab-${framework}`)?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Target framework"
      className="flex flex-col gap-1"
    >
      {FRAMEWORKS.map((framework, index) => {
        const selected = framework === value;
        return (
          <button
            key={framework}
            id={`export-tab-${framework}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls="export-panel"
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(framework)}
            onKeyDown={(event) => move(event, index)}
            className={cn(
              "rounded-md px-3 py-2 text-left text-sm font-medium transition-colors",
              selected
                ? "bg-primary-soft text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {FRAMEWORK_LABELS[framework]}
          </button>
        );
      })}
    </div>
  );
}

function ModeSwitch({
  value,
  framework,
  onChange,
}: {
  value: ExportMode;
  framework: Framework;
  onChange: (mode: ExportMode) => void;
}) {
  const canStarter = starterAvailable(framework);
  return (
    <div className="space-y-2">
      <div
        role="radiogroup"
        aria-label="Export mode"
        className="flex flex-col gap-1"
      >
        {MODES.map(({ mode, label, hint }) => {
          const disabled = mode === "starter" && !canStarter;
          const selected = mode === value;
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              aria-describedby={disabled ? "starter-unavailable" : undefined}
              onClick={() => onChange(mode)}
              className={cn(
                "rounded-md border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                selected
                  ? "border-primary bg-primary-soft"
                  : "border-transparent hover:bg-muted",
              )}
            >
              <span
                className={cn(
                  "block text-sm font-medium",
                  selected ? "text-primary" : "text-foreground",
                )}
              >
                {label}
              </span>
              <span className="block text-xs text-muted-foreground">
                {hint}
              </span>
            </button>
          );
        })}
      </div>
      {canStarter ? null : (
        <p id="starter-unavailable" className="px-1 text-xs text-muted-foreground">
          Starter projects are not available for {FRAMEWORK_LABELS[framework]}{" "}
          yet.
        </p>
      )}
    </div>
  );
}

function FileList({
  files,
  currentPath,
  onPick,
}: {
  files: GeneratedFile[];
  currentPath: string;
  onPick: (path: string) => void;
}) {
  return (
    <ul className="flex flex-col gap-1">
      {files.map((file) => {
        const current = file.path === currentPath;
        return (
          <li key={file.path}>
            <button
              type="button"
              aria-current={current ? "true" : undefined}
              title={file.path}
              onClick={() => onPick(file.path)}
              className={cn(
                "w-full truncate rounded-md px-2 py-1.5 text-left font-mono text-xs",
                current
                  ? "bg-primary-soft text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {file.path}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function ExportPlayground({ source }: ExportPlaygroundProps) {
  const [framework, setFramework] = useState<Framework>("html");
  const [requestedMode, setRequestedMode] = useState<ExportMode>("component");
  const [pickedPath, setPickedPath] = useState<string | null>(null);
  const toast = useToast();

  // A starter request falls back to the component export where none exists.
  const mode: ExportMode =
    requestedMode === "starter" && !starterAvailable(framework)
      ? "component"
      : requestedMode;

  const { state, retry } = useGeneratedExport(source, framework, mode);
  const ready = state.status === "ready" ? state.result : null;
  const files: GeneratedFile[] = ready?.files ?? [];
  const selected = files.find((f) => f.path === pickedPath) ?? files[0] ?? null;

  async function copySelected() {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(selected.content);
      toast.success(`Copied ${selected.path}.`);
    } catch {
      toast.error("Copy failed. Select the code and copy it manually.");
    }
  }

  async function downloadArchive() {
    if (!ready) return;
    try {
      const blob = await buildArchive(ready.files);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = archiveFileName(source.id, framework, mode);
      window.document.body.append(link);
      link.click();
      link.remove();
      // Give the browser a moment to start the download before releasing the URL.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Download started.");
    } catch {
      toast.error("The ZIP could not be created. Try again.");
    }
  }

  const lineCount = selected ? selected.content.split("\n").length : 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <li>
                <Link href="/components" className="hover:text-foreground">
                  Components
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li>
                <Link
                  href={`/editor/${source.id}`}
                  className="hover:text-foreground"
                >
                  {source.name}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-foreground">
                Export
              </li>
            </ol>
          </nav>
          <h1 className="text-2xl font-semibold tracking-tight">Export code</h1>
          <p className="text-sm text-muted-foreground">
            Generated from <span className="font-medium">{source.name}</span>.
            Read-only: copy the files or download them as a ZIP.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/editor/${source.id}`}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <ArrowLeft aria-hidden="true" />
            Back to editor
          </Link>
          <Link
            href={`/editor/${source.id}/history`}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <History aria-hidden="true" />
            Versions
          </Link>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <div
          role="group"
          aria-label="Export options"
          className="space-y-4 lg:sticky lg:top-[calc(var(--topbar-height)+1.5rem)]"
        >
          <RailSection id="rail-framework" title="Framework">
            <FrameworkTabs value={framework} onChange={setFramework} />
          </RailSection>
          <RailSection id="rail-output" title="Output">
            <ModeSwitch
              value={mode}
              framework={framework}
              onChange={setRequestedMode}
            />
          </RailSection>
          {ready && selected ? (
            <RailSection id="rail-files" title={`Files (${files.length})`}>
              <nav aria-label="Files">
                <FileList
                  files={files}
                  currentPath={selected.path}
                  onPick={setPickedPath}
                />
              </nav>
            </RailSection>
          ) : null}
        </div>

        <div
          id="export-panel"
          role="tabpanel"
          aria-labelledby={`export-tab-${framework}`}
          className="min-w-0 space-y-4"
        >
          {state.status === "loading" ? (
            <div
              role="status"
              aria-live="polite"
              className="h-[32rem] animate-pulse rounded-lg bg-muted"
            >
              <span className="sr-only">Generating files…</span>
            </div>
          ) : null}

          {state.status === "error" ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4"
            >
              <p className="text-sm text-destructive">
                This export could not be generated: {state.message}
              </p>
              <Button variant="secondary" size="sm" onClick={retry}>
                <RotateCcw aria-hidden="true" />
                Try again
              </Button>
            </div>
          ) : null}

          {ready && selected ? (
            <>
              <section
                aria-label="Code"
                className="overflow-hidden rounded-lg border bg-surface"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                  <p className="min-w-0 truncate font-mono text-xs text-muted-foreground">
                    {selected.path}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={copySelected}
                    >
                      <Copy aria-hidden="true" />
                      Copy file
                    </Button>
                    <Button size="sm" onClick={downloadArchive}>
                      <Download aria-hidden="true" />
                      Download ZIP
                    </Button>
                  </div>
                </div>
                <div className="h-[32rem] lg:h-[calc(100vh-24rem)] lg:min-h-[28rem]">
                  <CodeEditor
                    key={selected.path}
                    path={selected.path}
                    language={selected.language}
                    value={selected.content}
                  />
                </div>
                <div className="flex items-center justify-between border-t px-3 py-1.5 text-xs text-muted-foreground">
                  <span>{selected.language}</span>
                  <span>
                    {lineCount} {lineCount === 1 ? "line" : "lines"}
                  </span>
                </div>
              </section>

              <section
                aria-labelledby="export-warnings"
                className="rounded-lg border bg-surface p-4"
              >
                <h2
                  id="export-warnings"
                  className="flex items-center gap-2 text-sm font-semibold"
                >
                  {ready.warnings.length > 0 ? (
                    <TriangleAlert
                      className="size-4 text-warning"
                      aria-hidden="true"
                    />
                  ) : null}
                  Compatibility notes
                </h2>
                {ready.warnings.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No compatibility issues for this export.
                  </p>
                ) : (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                    {ready.warnings.map((warning, index) => (
                      <li key={`${warning.code}-${index}`}>
                        {warning.message}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
