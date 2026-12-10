import type { ComponentDocument } from "../schema/component.schema";
import { buildIR } from "./ir";
import type { FrameworkGenerator, GenerationResult } from "./types";
import { writeHtmlMarkup } from "./writers/html-markup";

/**
 * A Laravel Blade anonymous component. Usage: `<x-{slug} />`. Text is escaped
 * with numeric references, so Blade never reads it as an echo or directive.
 */
export async function generateLaravelComponent(
  document: ComponentDocument,
): Promise<GenerationResult> {
  const ir = buildIR(document);
  // @verbatim keeps Blade from compiling `@media` and other CSS at-rules.
  const content = `{{-- Usage: <x-${ir.slug} /> --}}
@verbatim
<style>
${ir.css}</style>
@endverbatim
${writeHtmlMarkup(ir.root)}
`;
  return {
    framework: "laravel",
    mode: "component",
    files: [
      {
        path: `resources/views/components/${ir.slug}.blade.php`,
        content,
        language: "php",
      },
    ],
    warnings: ir.warnings,
  };
}

export const laravelGenerator: FrameworkGenerator = {
  framework: "laravel",
  starter: false,
  generate: generateLaravelComponent,
};
