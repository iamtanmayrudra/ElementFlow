import { describe, expect, it } from "vitest";
import { buildIR } from "@/core/generators/ir";
import { writeHtmlMarkup } from "@/core/generators/writers/html-markup";
import type { ComponentDocument } from "@/core/schema/component.schema";
import type { ComponentNode } from "@/core/schema/node.schema";
import { accordionDocument } from "@/features/component-library/templates/sample-documents";

function withRootChildren(children: ComponentNode[]): ComponentDocument {
  return { ...accordionDocument, root: { ...accordionDocument.root, children } };
}

describe("accordion", () => {
  it("exports as a native details element with its title as the summary", () => {
    const ir = buildIR(accordionDocument);
    const first = ir.root.children[0];
    expect(first.tag).toBe("details");
    expect(first.children[0].tag).toBe("summary");
    expect(first.children[0].text).toBe("What is CompoForge?");
  });

  it("starts expanded only when the open prop is true", () => {
    const ir = buildIR(accordionDocument);
    const [open, closed] = ir.root.children;
    expect(open.attrs.some((a) => a.name === "open")).toBe(true);
    expect(closed.attrs.some((a) => a.name === "open")).toBe(false);
  });

  it("styles the summary through the shared stylesheet", () => {
    const ir = buildIR(accordionDocument);
    const summaryClass = ir.root.children[0].children[0].attrs.find((a) => a.name === "class");
    expect(summaryClass && summaryClass.value).toMatch(/-summary$/);
    expect(ir.css).toContain("cursor: pointer;");
    expect(ir.css).toContain(`.${summaryClass!.value as string}`);
  });

  it("writes markup that expands and collapses without script", () => {
    const html = writeHtmlMarkup(buildIR(accordionDocument).root);
    expect(html).toContain("<details");
    expect(html).toContain("<summary");
    expect(html).not.toContain("<script");
  });

  it("escapes a title that contains markup characters", () => {
    const panel = accordionDocument.root.children[0];
    const doc = withRootChildren([
      { ...panel, props: { title: "<b>Fish & chips</b>", open: false } },
    ]);
    const html = writeHtmlMarkup(buildIR(doc).root);
    // Numeric references, as escapeMarkup writes every markup character.
    expect(html).toContain("&#60;b&#62;Fish &#38; chips&#60;/b&#62;");
    expect(html).not.toContain("<b>Fish");
  });

  it("does not warn that it lacks behaviour, since details is native", () => {
    const codes = buildIR(accordionDocument).warnings.map((w) => w.code);
    expect(codes).not.toContain("no-behaviour");
  });
});
