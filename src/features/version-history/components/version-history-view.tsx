"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Code2, Save, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { countNodes } from "@/core/editor/tree-operations";
import type { ComponentDocument } from "@/core/schema/component.schema";
import {
  addVersion,
  DocumentApiError,
  removeVersion,
  saveComponent,
} from "@/features/component-library/services/document-api";

export interface VersionItem {
  id: string;
  savedAt: string;
  label: string;
  document: ComponentDocument;
}

/** Fixed format (UTC) so server and client render the same text. */
function formatTimestamp(iso: string): string {
  return `${new Date(iso).toISOString().replace("T", " ").slice(0, 16)} UTC`;
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof DocumentApiError ? error.message : fallback;
}

/**
 * Version history for one component. The data comes from the server; every
 * change goes through the API, then the page is refreshed to show the result.
 */
export function VersionHistoryView({
  componentId,
  current,
  versions,
}: {
  componentId: string;
  current: ComponentDocument;
  versions: VersionItem[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [label, setLabel] = useState("");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<void>, failure: string) {
    setBusy(true);
    try {
      await task();
      router.refresh();
      return true;
    } catch (error) {
      toast.error(messageOf(error, failure));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveCurrent() {
    const ok = await run(
      () => addVersion(componentId, current, label),
      "The version could not be saved. Try again.",
    );
    if (ok) {
      setLabel("");
      toast.success("Version saved.");
    }
  }

  async function undoRestore(previous: ComponentDocument) {
    await run(async () => {
      await saveComponent(previous);
      toast.info("Restored the state from before.");
    }, "Undo failed. The restored version is still in place.");
  }

  async function restore(version: VersionItem) {
    await run(async () => {
      // Keep the current state as a version first, so the restore can be undone.
      // The server skips this when the current state is already the newest version.
      await addVersion(componentId, current, "Before restore");
      await saveComponent(version.document);
      toast.success(`Restored the version from ${formatTimestamp(version.savedAt)}.`, {
        label: "Undo",
        onAction: () => void undoRestore(current),
      });
    }, "The version could not be restored. Try again.");
  }

  async function deleteVersion(versionId: string) {
    setConfirmingId(null);
    const ok = await run(
      () => removeVersion(componentId, versionId),
      "The version could not be deleted.",
    );
    if (ok) toast.success("Version deleted.");
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <header className="space-y-3">
        <nav aria-label="Editor pages" className="flex flex-wrap gap-2 text-sm">
          <Link
            href={`/editor/${componentId}`}
            className="inline-flex items-center gap-1 rounded-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to editor
          </Link>
          <span aria-hidden="true" className="text-muted-foreground">
            ·
          </span>
          <Link
            href={`/editor/${componentId}/export`}
            className="inline-flex items-center gap-1 rounded-sm text-muted-foreground hover:text-foreground"
          >
            <Code2 className="size-4" aria-hidden="true" />
            Export code
          </Link>
        </nav>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Version history</h1>
          <p className="text-sm text-muted-foreground">
            Snapshots of <span className="font-medium">{current.name}</span> saved
            to your account. Restoring a version first saves the current state, so
            you can undo it.
          </p>
        </div>
      </header>

      <form
        className="flex flex-wrap items-end gap-3 rounded-lg border bg-surface p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void saveCurrent();
        }}
      >
        <div className="min-w-56 flex-1 space-y-1">
          <label htmlFor="version-label" className="text-sm font-medium">
            Label (optional)
          </label>
          <Input
            id="version-label"
            value={label}
            maxLength={80}
            placeholder="e.g. Before the new hero"
            onChange={(event) => setLabel(event.target.value)}
          />
        </div>
        <Button type="submit" disabled={busy}>
          <Save aria-hidden="true" />
          Save current version
        </Button>
      </form>

      {versions.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No saved versions yet. Save the current state, or versions are kept here
          as you save.
        </div>
      ) : (
        <ol aria-label="Saved versions" className="space-y-3">
          {versions.map((version) => {
            const nodes = countNodes(version.document.root);
            const confirming = confirmingId === version.id;
            return (
              <li
                key={version.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-surface p-4"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {version.label || "Untitled version"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <time dateTime={version.savedAt}>
                      {formatTimestamp(version.savedAt)}
                    </time>
                    {` · ${nodes} ${nodes === 1 ? "node" : "nodes"}`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => void restore(version)}
                  >
                    <Undo2 aria-hidden="true" />
                    Restore
                  </Button>
                  {confirming ? (
                    <>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={busy}
                        onClick={() => void deleteVersion(version.id)}
                      >
                        Confirm delete
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setConfirmingId(null)}>
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete version ${version.label || formatTimestamp(version.savedAt)}`}
                      onClick={() => setConfirmingId(version.id)}
                    >
                      <Trash2 aria-hidden="true" />
                      Delete
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
