import { describe, expect, it } from "vitest";
import {
  HISTORY_LIMIT,
  breakCoalescing,
  canRedo,
  canUndo,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
} from "@/core/editor/history";

describe("history", () => {
  it("records, undoes and redoes snapshots", () => {
    let h = createHistory("a");
    expect(canUndo(h)).toBe(false);

    h = pushHistory(h, "b");
    h = pushHistory(h, "c");
    expect(h.present).toBe("c");

    h = undoHistory(h);
    expect(h.present).toBe("b");
    expect(canRedo(h)).toBe(true);

    h = undoHistory(h);
    expect(h.present).toBe("a");
    expect(undoHistory(h)).toBe(h); // nothing left

    h = redoHistory(redoHistory(h));
    expect(h.present).toBe("c");
    expect(redoHistory(h)).toBe(h);
  });

  it("clears redo when a new change is made after undo", () => {
    let h = pushHistory(pushHistory(createHistory("a"), "b"), "c");
    h = undoHistory(h);
    h = pushHistory(h, "d");
    expect(h.future).toEqual([]);
    expect(h.present).toBe("d");
  });

  it("ignores a change that produces the same snapshot", () => {
    const h = createHistory("a");
    expect(pushHistory(h, "a")).toBe(h);
  });

  it("coalesces consecutive changes that share a key into one step", () => {
    let h = createHistory("a");
    h = pushHistory(h, "b", "typing");
    h = pushHistory(h, "c", "typing");
    h = pushHistory(h, "d", "typing");
    expect(h.past).toEqual(["a"]);

    h = undoHistory(h);
    expect(h.present).toBe("a");
  });

  it("starts a new step when the key changes or coalescing is broken", () => {
    let h = pushHistory(createHistory("a"), "b", "k1");
    h = pushHistory(h, "c", "k2");
    expect(h.past).toEqual(["a", "b"]);

    h = breakCoalescing(h);
    h = pushHistory(h, "d", "k2");
    expect(h.past).toEqual(["a", "b", "c"]);
  });

  it("does not coalesce across an undo", () => {
    let h = pushHistory(createHistory("a"), "b", "k");
    h = undoHistory(h);
    h = pushHistory(h, "c", "k");
    expect(h.past).toEqual(["a"]);
    expect(h.present).toBe("c");
  });

  it("caps the number of undo steps", () => {
    let h = createHistory(0);
    for (let i = 1; i <= HISTORY_LIMIT + 20; i++) h = pushHistory(h, i);
    expect(h.past).toHaveLength(HISTORY_LIMIT);
    expect(h.past[0]).toBe(20); // values 0..119 were past; the oldest 20 dropped
  });
});
