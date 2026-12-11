"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { DocumentApiError, deleteComponent, renameComponent } from "../services/document-api";

export type ComponentOrigin = "sample" | "edited" | "saved";

interface ComponentCardActionsProps {
  componentId: string;
  name: string;
  /** "saved": the account's own; "edited": a sample with the account's copy; "sample": built-in. */
  origin: ComponentOrigin;
}

function messageFor(error: unknown): string {
  return error instanceof DocumentApiError ? error.message : "Something went wrong. Try again.";
}

/**
 * Rename, delete and reset tools for one component card. Sits above the card's
 * link overlay, so its buttons receive the clicks.
 */
export function ComponentCardActions({ componentId, name, origin }: ComponentCardActionsProps) {
  const router = useRouter();
  const toast = useToast();
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(name);
  const [busy, setBusy] = useState(false);
  // Deleting is two clicks, like the editor's Reset, so a stray click cannot remove work.
  const [confirming, setConfirming] = useState(false);

  // A sample has no copy to delete; an edited sample's delete restores the original.
  const removable = origin !== "sample";
  const removeLabel = origin === "edited" ? "Reset" : "Delete";
  const removeDone =
    origin === "edited"
      ? `Reset "${name}" to the original sample.`
      : `Deleted "${name}".`;

  async function submitRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = draft.trim();
    if (!next || next === name) {
      setRenaming(false);
      setDraft(name);
      return;
    }
    setBusy(true);
    try {
      await renameComponent(componentId, next);
      toast.success(`Renamed to "${next}".`);
      setRenaming(false);
      router.refresh();
    } catch (error) {
      toast.error(messageFor(error));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await deleteComponent(componentId);
      toast.success(removeDone);
      setConfirming(false);
      router.refresh();
    } catch (error) {
      toast.error(messageFor(error));
    } finally {
      setBusy(false);
    }
  }

  if (renaming) {
    return (
      <form
        onSubmit={submitRename}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setRenaming(false);
            setDraft(name);
          }
        }}
        className="relative z-10 flex w-full items-center gap-2"
        aria-label={`Rename ${name}`}
      >
        <Input
          autoFocus
          value={draft}
          maxLength={100}
          onChange={(event) => setDraft(event.target.value)}
          aria-label="Component name"
          className="h-8 flex-1 text-sm"
        />
        <Button type="submit" size="sm" disabled={busy}>
          Save
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            setRenaming(false);
            setDraft(name);
          }}
        >
          Cancel
        </Button>
      </form>
    );
  }

  return (
    <div className="relative z-10 flex w-full flex-wrap items-center gap-1">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={busy}
        aria-label={`Rename ${name}`}
        onClick={() => {
          setDraft(name);
          setRenaming(true);
        }}
      >
        Rename
      </Button>
      {removable ? (
        <Button
          type="button"
          size="sm"
          variant={confirming ? "destructive" : "ghost"}
          disabled={busy}
          aria-label={`${removeLabel} ${name}`}
          onBlur={() => setConfirming(false)}
          onClick={() => {
            if (confirming) {
              void remove();
            } else {
              setConfirming(true);
            }
          }}
        >
          {confirming ? "Click to confirm" : removeLabel}
        </Button>
      ) : null}
    </div>
  );
}
