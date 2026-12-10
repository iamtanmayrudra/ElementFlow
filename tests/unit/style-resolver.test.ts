import { describe, expect, it } from "vitest";
import { createNode } from "@/core/editor/node-factory";
import {
  resolveNodeStyle,
  resolveTokenReferences,
} from "@/core/renderer/style-resolver";
import { getCascade } from "@/core/responsive/breakpoint-resolver";
import { mergeResponsiveStyles } from "@/core/responsive/responsive-styles";
import type { ComponentNode } from "@/core/schema/node.schema";
import type { DesignTokens } from "@/core/schema/tokens.schema";

const tokens: DesignTokens = {
  colors: { primary: "#4f46e5" },
  spacing: { sm: "8px", md: "16px" },
  fontSizes: {},
  radii: {},
  shadows: {},
};

function node(styles: ComponentNode["styles"]): ComponentNode {
  return { ...createNode("paragraph", { id: "p" }), styles };
}

describe("getCascade", () => {
  it("is desktop-first", () => {
    expect(getCascade("desktop")).toEqual(["desktop"]);
    expect(getCascade("tablet")).toEqual(["desktop", "tablet"]);
    expect(getCascade("mobile")).toEqual(["desktop", "tablet", "mobile"]);
  });
});

describe("mergeResponsiveStyles", () => {
  const styles: ComponentNode["styles"] = {
    base: { fontSize: "20px", color: "black" },
    responsive: { tablet: { fontSize: "16px" }, mobile: { color: "red" } },
  };

  it("uses only base styles on desktop", () => {
    expect(mergeResponsiveStyles(styles, "desktop")).toEqual({
      fontSize: "20px",
      color: "black",
    });
  });

  it("applies the tablet override on tablet", () => {
    expect(mergeResponsiveStyles(styles, "tablet")).toEqual({
      fontSize: "16px",
      color: "black",
    });
  });

  it("cascades tablet overrides into mobile, with mobile winning conflicts", () => {
    expect(mergeResponsiveStyles(styles, "mobile")).toEqual({
      fontSize: "16px",
      color: "red",
    });
    const conflicting = {
      base: { fontSize: "20px" },
      responsive: {
        tablet: { fontSize: "16px" },
        mobile: { fontSize: "12px" },
      },
    } satisfies ComponentNode["styles"];
    expect(mergeResponsiveStyles(conflicting, "mobile").fontSize).toBe("12px");
  });

  it("does not mutate its input", () => {
    mergeResponsiveStyles(styles, "mobile");
    expect(styles.base).toEqual({ fontSize: "20px", color: "black" });
  });
});

describe("token resolution", () => {
  it("replaces single and multiple references", () => {
    expect(resolveTokenReferences("token(colors.primary)", tokens)).toBe(
      "#4f46e5",
    );
    expect(
      resolveTokenReferences("token(spacing.sm) token( spacing.md )", tokens),
    ).toBe("8px 16px");
  });

  it("leaves unknown references and numbers untouched", () => {
    expect(resolveTokenReferences("token(colors.nope)", tokens)).toBe(
      "token(colors.nope)",
    );
    expect(resolveTokenReferences("token(bogus.x)", tokens)).toBe(
      "token(bogus.x)",
    );
    expect(resolveTokenReferences(1.5, tokens)).toBe(1.5);
  });

  it("does not resolve prototype keys as tokens", () => {
    expect(resolveTokenReferences("token(colors.constructor)", tokens)).toBe(
      "token(colors.constructor)",
    );
  });
});

describe("resolveNodeStyle", () => {
  it("combines cascade and tokens", () => {
    const style = resolveNodeStyle(
      node({
        base: { color: "token(colors.primary)", padding: "token(spacing.md)" },
        responsive: { mobile: { padding: "token(spacing.sm)" } },
      }),
      "mobile",
      tokens,
    );
    expect(style).toEqual({ color: "#4f46e5", padding: "8px" });
  });
});
