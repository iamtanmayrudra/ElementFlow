import { describe, expect, it } from "vitest";
import {
  SIDEBAR_COLLAPSED_KEY,
  parseCollapsed,
} from "@/components/layout/sidebar-state";

describe("sidebar collapsed preference", () => {
  it("collapses only for the exact stored value", () => {
    expect(parseCollapsed("true")).toBe(true);
  });

  it("expands for missing, false and unexpected values", () => {
    expect(parseCollapsed(null)).toBe(false);
    expect(parseCollapsed("false")).toBe(false);
    expect(parseCollapsed("TRUE")).toBe(false);
    expect(parseCollapsed("1")).toBe(false);
    expect(parseCollapsed("")).toBe(false);
  });

  it("uses a namespaced storage key", () => {
    expect(SIDEBAR_COLLAPSED_KEY).toBe("compoforge:sidebar-collapsed");
  });
});
