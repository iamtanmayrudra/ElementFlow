"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore, useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  DocumentApiError,
  importComponents,
  type ImportPayload,
} from "../services/document-api";

/*
 * Components used to live only in this browser. This offers a one-time copy of
 * them into the signed-in account. The browser copies are left in place, so
 * nothing is lost if the import fails.
 */

const DOCUMENT_PREFIX = "compoforge:document:";
const VERSION_PREFIX = "compoforge:versions:";
const CHANGED_EVENT = "compoforge:local-import-changed";

function doneKey(userId: string): string {
  return `compoforge:imported:${userId}`;
}

function readBrowserComponents(): ImportPayload {
  const documents = new Map<string, unknown>();
  const versions = new Map<string, ImportPayload["documents"][number]["versions"]>();

  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (!key) continue;
    const raw = window.localStorage.getItem(key);
    if (raw === null) continue;
    try {
      if (key.startsWith(DOCUMENT_PREFIX)) {
        documents.set(key.slice(DOCUMENT_PREFIX.length), JSON.parse(raw));
      } else if (key.startsWith(VERSION_PREFIX)) {
        const list = JSON.parse(raw) as unknown;
        if (!Array.isArray(list)) continue;
        const entries = list.flatMap((entry) => {
          if (typeof entry !== "object" || entry === null) return [];
          const v = entry as Record<string, unknown>;
          return typeof v.savedAt === "string" && typeof v.label === "string"
            ? [{ savedAt: v.savedAt, label: v.label, document: v.document }]
            : [];
        });
        versions.set(key.slice(VERSION_PREFIX.length), entries);
      }
    } catch {
      // Unreadable entries are left out; the server validates what is sent.
    }
  }

  return {
    documents: [...documents.entries()].slice(0, 200).map(([id, document]) => ({
      document,
      versions: versions.get(id) ?? [],
    })),
  };
}

/** "none", "done", or "available:<count>". Cheap: counts keys, parses nothing. */
function snapshot(userId: string): string {
  try {
    if (window.localStorage.getItem(doneKey(userId)) === "true") return "done";
    let count = 0;
    for (let i = 0; i < window.localStorage.length; i++) {
      if (window.localStorage.key(i)?.startsWith(DOCUMENT_PREFIX)) count += 1;
    }
    return count === 0 ? "none" : `available:${Math.min(count, 200)}`;
  } catch {
    return "none";
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED_EVENT, onChange);
  };
}

export function ImportLocalComponents({ userId }: { userId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const state = useSyncExternalStore(
    subscribe,
    () => snapshot(userId),
    () => "none",
  );

  if (!state.startsWith("available:")) return null;
  const count = Number(state.slice("available:".length));

  async function runImport() {
    setBusy(true);
    try {
      const outcome = await importComponents(readBrowserComponents());
      window.localStorage.setItem(doneKey(userId), "true");
      window.dispatchEvent(new Event(CHANGED_EVENT));
      const parts = [`Imported ${outcome.imported}`];
      if (outcome.skipped) parts.push(`${outcome.skipped} already in your account`);
      if (outcome.invalid) parts.push(`${outcome.invalid} could not be read`);
      if (outcome.overLimit) parts.push(`${outcome.overLimit} over the limit`);
      toast.success(`${parts.join(", ")}.`);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof DocumentApiError
          ? error.message
          : "The import did not finish. Your browser copies are unchanged.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="import-local-heading"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed bg-surface p-4"
    >
      <div>
        <h2 id="import-local-heading" className="text-base font-semibold">
          Components saved in this browser
        </h2>
        <p className="text-sm text-muted-foreground">
          {count} {count === 1 ? "component" : "components"} from before accounts
          existed. Copy them into your account to use them anywhere.
        </p>
      </div>
      <Button onClick={() => void runImport()} disabled={busy}>
        {busy ? "Importing…" : "Import to my account"}
      </Button>
    </section>
  );
}
