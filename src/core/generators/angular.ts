import type { ComponentDocument } from "../schema/component.schema";
import { escapeTemplateLiteral } from "./escape";
import { formatSource } from "./format";
import { buildIR } from "./ir";
import type { FrameworkGenerator, GenerationResult } from "./types";
import { writeHtmlMarkup } from "./writers/html-markup";

/**
 * A standalone Angular component with an inline template and styles. The
 * template is checked with Angular's own parser before it is embedded.
 */
export async function generateAngularComponent(
  document: ComponentDocument,
): Promise<GenerationResult> {
  const ir = buildIR(document);
  const className = `${ir.pascalName}Component`;
  const selector = `cf-${ir.slug}`;

  const template = await formatSource(
    writeHtmlMarkup(ir.root),
    "angular",
    `${ir.slug}.component.html`,
  );

  const source = `import { Component } from "@angular/core";

@Component({
  selector: "${selector}",
  standalone: true,
  template: \`${escapeTemplateLiteral(template.trim())}\`,
  styles: [\`${escapeTemplateLiteral(ir.css)}\`],
})
export class ${className} {}
`;
  const ts = await formatSource(
    source,
    "typescript",
    `${ir.slug}.component.ts`,
  );

  return {
    framework: "angular",
    mode: "component",
    files: [
      {
        path: `${ir.slug}.component.ts`,
        content: ts,
        language: "typescript",
      },
    ],
    warnings: ir.warnings,
  };
}

export const angularGenerator: FrameworkGenerator = {
  framework: "angular",
  starter: false,
  generate: generateAngularComponent,
};
