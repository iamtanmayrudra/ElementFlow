"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchAIProvider,
  type AIClientError,
  type AIClientResult,
} from "../services/ai-client";

export type AIRequestState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; value: T }
  | { status: "error"; error: AIClientError };

/**
 * Runs one cancellable AI request at a time and exposes its state for the
 * loading / failure / retry UI. A newer `run` supersedes an older one, and
 * unmounting cancels whatever is in flight.
 */
export function useAIRequest<T>() {
  const [state, setState] = useState<AIRequestState<T>>({ status: "idle" });
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const run = useCallback(
    async (
      task: (signal: AbortSignal) => Promise<AIClientResult<T>>,
    ): Promise<AIClientResult<T>> => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      setState({ status: "loading" });

      const result = await task(controller.signal);

      // Ignore the outcome of a request that was cancelled or superseded.
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setState(
          result.ok
            ? { status: "success", value: result.value }
            : result.error.code === "aborted"
              ? { status: "idle" }
              : { status: "error", error: result.error },
        );
      }
      return result;
    },
    [],
  );

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setState({ status: "idle" });
  }, []);

  const reset = useCallback(() => setState({ status: "idle" }), []);

  return { state, run, cancel, reset };
}

/** The server's AI provider ("demo" or "anthropic"), once known. */
export function useAIProvider(): string | null {
  const [provider, setProvider] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchAIProvider().then((value) => {
      if (!cancelled) setProvider(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return provider;
}
