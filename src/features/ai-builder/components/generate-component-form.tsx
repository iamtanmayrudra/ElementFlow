"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/input";
import { MAX_PROMPT_LENGTH } from "@/core/ai/service";
import {
  createComponent,
  DocumentApiError,
} from "@/features/component-library/services/document-api";
import { useAIProvider, useAIRequest } from "../hooks/use-ai-request";
import {
  generateComponent,
  type AIClientError,
  type GeneratedComponent,
} from "../services/ai-client";
import { AIFailure, AILoading, DemoModeNotice } from "./ai-status-notes";

const EXAMPLES = [
  "A pricing section for a design tool",
  "A login form for a banking app",
  "Customer testimonials for a yoga studio",
  "A dark hero section for a security product",
];

/**
 * "Create with AI": a prompt becomes a validated component document that is
 * saved to the signed-in account and opened in the regular visual editor.
 */
export function GenerateComponentForm() {
  const router = useRouter();
  const provider = useAIProvider();
  const { state, run, cancel } = useAIRequest<GeneratedComponent>();
  const [prompt, setPrompt] = useState("");
  const [saveError, setSaveError] = useState<AIClientError | null>(null);
  const [opening, setOpening] = useState(false);

  const trimmed = prompt.trim();
  const busy = state.status === "loading" || opening;

  const submit = async () => {
    if (trimmed.length < 3 || busy) return;
    setSaveError(null);

    const result = await run((signal) => generateComponent(trimmed, signal));
    if (!result.ok) return;

    try {
      await createComponent(result.value.document);
    } catch (error) {
      setSaveError({
        code: "bad_response",
        message:
          error instanceof DocumentApiError
            ? error.message
            : "The component was created but could not be saved. Try again.",
        retryable: true,
      });
      return;
    }
    setOpening(true);
    router.push(`/editor/${result.value.document.id}`);
  };

  const failure = state.status === "error" ? state.error : saveError;

  return (
    <Card className="p-5">
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
            Create with AI
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Describe a component. It opens in the visual editor, where you can
            change anything by hand.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ai-prompt">What should it be?</Label>
          <Textarea
            id="ai-prompt"
            rows={3}
            maxLength={MAX_PROMPT_LENGTH}
            value={prompt}
            disabled={busy}
            placeholder="e.g. A pricing section with three plans for a note-taking app"
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                void submit();
              }
            }}
          />
        </div>

        <ul className="flex flex-wrap gap-2" aria-label="Example prompts">
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPrompt(example)}
                className="rounded-full border bg-surface px-3 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
              >
                {example}
              </button>
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs tabular-nums text-muted-foreground">
            {prompt.length}/{MAX_PROMPT_LENGTH} · Ctrl+Enter to create
          </span>
          <Button type="submit" disabled={busy || trimmed.length < 3}>
            <Sparkles aria-hidden="true" />
            {opening ? "Opening editor…" : "Generate"}
          </Button>
        </div>

        {state.status === "loading" ? (
          <AILoading label="Designing your component…" onCancel={cancel} />
        ) : null}
        {failure ? (
          <AIFailure error={failure} onRetry={() => void submit()} />
        ) : null}
        {provider === "demo" ? <DemoModeNotice /> : null}
      </form>
    </Card>
  );
}
