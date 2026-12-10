import { CircleAlert, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AIClientError } from "../services/ai-client";

/** Shown when the server has no AI credentials and uses the offline generator. */
export function DemoModeNotice({ compact = false }: { compact?: boolean }) {
  return (
    <p
      role="note"
      className="rounded-md bg-muted px-2.5 py-2 text-xs text-muted-foreground"
    >
      <strong className="text-foreground">Demo mode.</strong>{" "}
      {compact
        ? "No AI key is configured, so a simple built-in generator is used."
        : "No AI key is configured on the server, so a simple built-in generator with a limited vocabulary is used. Set ANTHROPIC_API_KEY to enable the full AI."}
    </p>
  );
}

export function AILoading({
  label,
  onCancel,
}: {
  label: string;
  onCancel: () => void;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-2 rounded-md bg-primary-soft px-2.5 py-2 text-xs text-primary"
    >
      <span className="flex items-center gap-2">
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
        {label}
      </span>
      <button
        type="button"
        onClick={onCancel}
        className="rounded-sm font-medium underline underline-offset-2 hover:no-underline"
      >
        Cancel
      </button>
    </div>
  );
}

export function AIFailure({
  error,
  onRetry,
}: {
  error: AIClientError;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="space-y-2 rounded-md border border-destructive/30 bg-destructive/5 px-2.5 py-2 text-xs"
    >
      <p className="flex items-start gap-1.5 text-destructive">
        <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
        <span>{error.message}</span>
      </p>
      {error.retryable ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
