import { describe, expect, it } from "vitest";
import {
  MAX_TOASTS,
  toastDuration,
  toastReducer,
  type ToastItem,
} from "@/components/ui/toast-reducer";

const toast = (id: string, tone: ToastItem["tone"] = "info"): ToastItem => ({
  id,
  tone,
  message: `message ${id}`,
});

describe("toastReducer", () => {
  it("appends toasts in order", () => {
    const state = toastReducer(toastReducer([], { type: "add", toast: toast("a") }), {
      type: "add",
      toast: toast("b"),
    });
    expect(state.map((t) => t.id)).toEqual(["a", "b"]);
  });

  it("keeps only the newest MAX_TOASTS", () => {
    let state: ToastItem[] = [];
    for (const id of ["a", "b", "c", "d", "e"]) {
      state = toastReducer(state, { type: "add", toast: toast(id) });
    }
    expect(state).toHaveLength(MAX_TOASTS);
    expect(state.map((t) => t.id)).toEqual(["c", "d", "e"]);
  });

  it("dismisses one toast by id and leaves the others", () => {
    const state = [toast("a"), toast("b", "error")];
    expect(toastReducer(state, { type: "dismiss", id: "a" }).map((t) => t.id)).toEqual(["b"]);
  });

  it("ignores dismissal of an unknown id", () => {
    const state = [toast("a")];
    expect(toastReducer(state, { type: "dismiss", id: "missing" })).toEqual(state);
  });
});

describe("toastDuration", () => {
  it("keeps errors visible longer than confirmations", () => {
    expect(toastDuration("error", false)).toBeGreaterThan(toastDuration("success", false));
  });

  it("gives toasts with an action the longest time to act", () => {
    expect(toastDuration("success", true)).toBeGreaterThan(toastDuration("error", false));
  });
});
