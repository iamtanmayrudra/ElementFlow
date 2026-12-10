import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createNode } from "@/core/editor/node-factory";
import { ComponentRenderer } from "@/core/renderer/component-renderer";
import { COMPONENT_REGISTRY } from "@/core/renderer/component-registry";
import type { Breakpoint } from "@/core/schema/breakpoint";
import type { ComponentDocument } from "@/core/schema/component.schema";
import { NODE_TYPES } from "@/core/schema/node-types";
import type { ComponentNode } from "@/core/schema/node.schema";
import {
  heroSectionDocument,
  signupCardDocument,
} from "@/features/component-library/templates/sample-documents";

function render(
  document: ComponentDocument,
  options: { breakpoint?: Breakpoint; interactive?: boolean } = {},
): string {
  return renderToStaticMarkup(
    createElement(ComponentRenderer, { document, ...options }),
  );
}

/** Wrap a single child in a section so renderer-level fallbacks can be tested. */
function docWith(child: ComponentNode): ComponentDocument {
  return {
    ...heroSectionDocument,
    root: { ...createNode("section", { id: "root" }), children: [child] },
  };
}

describe("registry", () => {
  it("has a renderer for every node type", () => {
    expect(Object.keys(COMPONENT_REGISTRY).sort()).toEqual(
      [...NODE_TYPES].sort(),
    );
  });
});

describe("ComponentRenderer", () => {
  it("renders the hero fixture structure and content", () => {
    const html = render(heroSectionDocument);
    expect(html).toContain("<section");
    expect(html).toContain("<h1");
    expect(html).toContain("Design once. Build everywhere.");
    expect(html).toContain('data-node-id="hero-title"');
    expect(html).toContain('data-node-type="grid"');
    expect(html).toContain("<img");
    expect(html).toContain('src="/images/placeholder.svg"');
    // Three feature cards, each with an h3.
    expect(html.match(/<h3/g)).toHaveLength(3);
  });

  it("renders every form control in the sign-up fixture", () => {
    const html = render(signupCardDocument);
    for (const tag of [
      "<input",
      "<textarea",
      "<select",
      'type="checkbox"',
      "<hr",
      "<button",
    ]) {
      expect(html).toContain(tag);
    }
    expect(html).toContain("<option>Designer</option>");
  });

  it("resolves design tokens into inline styles", () => {
    const html = render(heroSectionDocument);
    expect(html).toContain("background-color:#f5f3ff");
    expect(html).not.toContain("token(");
  });

  it("applies responsive overrides for the active breakpoint", () => {
    expect(render(heroSectionDocument, { breakpoint: "desktop" })).toContain(
      "font-size:56px",
    );
    expect(render(heroSectionDocument, { breakpoint: "tablet" })).toContain(
      "font-size:44px",
    );
    expect(render(heroSectionDocument, { breakpoint: "mobile" })).toContain(
      "font-size:32px",
    );
    expect(render(heroSectionDocument, { breakpoint: "mobile" })).toContain(
      "grid-template-columns:1fr",
    );
  });

  it("keeps links inert on the canvas and navigable when interactive", () => {
    expect(render(heroSectionDocument)).not.toContain("href=");
    const live = render(heroSectionDocument, { interactive: true });
    expect(live).toContain('href="/templates"');
  });

  it("opens new-tab links safely", () => {
    const link = createNode("link", {
      id: "l",
      props: { text: "Out", href: "https://example.com", newTab: true },
    });
    const html = render(docWith(link), { interactive: true });
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("escapes text instead of injecting HTML", () => {
    const evil = createNode("paragraph", {
      id: "p",
      props: {
        text: '<script>alert("x")</script><img src=x onerror=alert(1)>',
      },
    });
    const html = render(docWith(evil));
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
  });

  it("never emits an unsafe URL even if validation was bypassed", () => {
    const link = createNode("link", {
      id: "l",
      props: { text: "x", href: "javascript:alert(1)", newTab: false },
    });
    const image = createNode("image", {
      id: "i",
      props: { src: "javascript:alert(1)", alt: "" },
    });
    const html = render(
      docWith({
        ...createNode("section", { id: "wrap" }),
        children: [link, image],
      }),
      {
        interactive: true,
      },
    );
    expect(html).not.toContain("javascript:");
  });

  it("drops nodes whose type is not registered", () => {
    const rogue = {
      ...createNode("paragraph", { id: "rogue" }),
      type: "iframe",
    } as unknown as ComponentNode;
    const html = render(docWith(rogue));
    expect(html).not.toContain("rogue");
    expect(html).not.toContain("iframe");
  });
});
