import * as lucide from "lucide-react";
import { describe, expect, it } from "vitest";
import { ICON_COMPONENTS, renderIconMarkup } from "@/core/generators/icons";
import { pascalCase } from "@/core/generators/naming";
import { ICON_NAMES } from "@/core/schema/node-types";

describe("icon set", () => {
  it("has a lucide component for every icon name, in the preview and in exports", () => {
    for (const name of ICON_NAMES) {
      expect(ICON_COMPONENTS[name], name).toBeDefined();
    }
  });

  it("names every icon with a lucide export the React generator can import", () => {
    // The React export imports `pascalCase(name)` from lucide-react, so it must exist.
    for (const name of ICON_NAMES) {
      expect(lucide, name).toHaveProperty(pascalCase(name));
    }
  });

  it("renders every icon as an SVG, labelled only when a label is given", () => {
    for (const name of ICON_NAMES) {
      const decorative = renderIconMarkup(name, { className: "icon" });
      expect(decorative, name).toMatch(/^<svg[^>]*aria-hidden="true"/);

      const labelled = renderIconMarkup(name, { className: "icon", label: "Go" });
      expect(labelled, name).toContain('role="img"');
      expect(labelled, name).toContain('aria-label="Go"');
    }
  });

  it("keeps the original icons, so saved components stay valid", () => {
    for (const name of ["star", "check", "arrow-right", "mail", "heart", "zap", "shield", "globe"]) {
      expect(ICON_NAMES).toContain(name);
    }
  });
});
