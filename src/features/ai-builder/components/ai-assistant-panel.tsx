"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/input";
import { MAX_PROMPT_LENGTH } from "@/core/ai/service";
import {
  useEditorStore,
  useEditorStoreApi,
} from "@/features/visual-editor/store/editor-store-context";
import { selectSelectedNode } from "@/features/visual-editor/store/editor.store";
import { getNodeTitle } from "@/features/visual-editor/utils/node-display";
import { useAIProvider, useAIRequest } from "../hooks/use-ai-request";
import { modifyComponent, type ModifiedComponent } from "../services/ai-client";
import { AIFailure, AILoading, DemoModeNotice } from "./ai-status-notes";

const EXAMPLES = [
  "Make the heading bigger",
  "Make the button green",
  "Stack the layout on mobile",
  "Add a badge",
];

/**
 * Left-panel assistant: describe a change in words and the AI returns a small
 * validated patch, applied as one undoable step to whatever is selected (or
 * the whole component).
 */
export function AiAssistantPanel() {
  const store = useEditorStoreApi();
  const selected = useEditorStore(selectSelectedNode);
  const applyAiPatch = useEditorStore((s) => s.applyAiPatch);
  const undo = useEditorStore((s) => s.undo);
  const provider = useAIProvider();
  const { state, run, cancel, reset } = useAIRequest<ModifiedComponent>();

  const toast = useToast();
  const [instruction, setInstruction] = useState("");

  const trimmed = instruction.trim();
  const busy = state.status === "loading";

  const submit = async () => {
    if (trimmed.length < 3 || busy) return;

    // Read the live document at call time; the patch is applied to whatever
    // the document is when the answer arrives.
    const { history, selectedNodeId } = store.getState();
    const result = await run((signal) =>
      modifyComponent(
        { document: history.present, instruction: trimmed, selectedNodeId },
        signal,
      ),
    );
    if (!result.ok) return;

    const outcome = applyAiPatch(result.value.patch);
    if (outcome.ok) {
      toast.success(result.value.summary || "Updated the component.", {
        label: "Undo",
        onAction: undo,
      });
      setInstruction("");
      reset();
    } else {
      toast.error(
        "The component changed while the AI was working, so its edit no longer fits. Try again.",
      );
    }
  };

  return (
    <div className="space-y-3 p-3">
      <div>
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          <Sparkles className="size-4 text-primary" aria-hidden="true" />
          Ask AI
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Applies to{" "}
          <strong className="text-foreground">
            {selected ? getNodeTitle(selected) : "the whole component"}
          </strong>
          . Every change is one undo step.
        </p>
      </div>

      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Label htmlFor="ai-instruction" className="text-xs">
          Describe a change
        </Label>
        <Textarea
          id="ai-instruction"
          rows={4}
          maxLength={MAX_PROMPT_LENGTH}
          value={instruction}
          disabled={busy}
          placeholder="e.g. Make the heading bigger and center it"
          onChange={(event) => setInstruction(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              void submit();
            }
          }}
          className="min-h-20 text-sm"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs tabular-nums text-muted-foreground">
            {instruction.length}/{MAX_PROMPT_LENGTH}
          </span>
          <Button type="submit" size="sm" disabled={busy || trimmed.length < 3}>
            <Sparkles aria-hidden="true" />
            Apply
          </Button>
        </div>
      </form>

      {busy ? <AILoading label="Working on it…" onCancel={cancel} /> : null}

      {state.status === "error" ? (
        <AIFailure error={state.error} onRetry={() => void submit()} />
      ) : null}

      <div>
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">Try</p>
        <ul className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button
                type="button"
                disabled={busy}
                onClick={() => setInstruction(example)}
                className="rounded-full border bg-surface px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
              >
                {example}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {provider === "demo" ? <DemoModeNotice compact /> : null}
    </div>
  );
}
