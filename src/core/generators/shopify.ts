import type { ComponentDocument } from "../schema/component.schema";
import { buildIR } from "./ir";
import type {
  FrameworkGenerator,
  GenerationResult,
  GenerationWarning,
} from "./types";
import { writeHtmlMarkup } from "./writers/html-markup";

/** Shopify limits a section schema name to 25 characters. */
const SCHEMA_NAME_LIMIT = 25;

/**
 * A Shopify Online Store 2.0 section. Styles go in `{% stylesheet %}` and the
 * schema is a valid (empty-settings) JSON block, so the section can be added
 * to a theme as is.
 */
export async function generateShopifySection(
  document: ComponentDocument,
): Promise<GenerationResult> {
  const ir = buildIR(document);
  const schemaName = ir.name.slice(0, SCHEMA_NAME_LIMIT);
  const warnings: GenerationWarning[] = [...ir.warnings];
  if (ir.name.length > SCHEMA_NAME_LIMIT) {
    warnings.push({
      code: "name-truncated",
      message: `The section name was shortened to ${SCHEMA_NAME_LIMIT} characters to fit Shopify's schema limit.`,
    });
  }
  warnings.push({
    code: "shopify-static",
    message:
      "Text and colours are fixed in the section code. Add theme settings in Shopify if merchants need to edit them.",
  });

  const schema = JSON.stringify(
    {
      name: schemaName,
      settings: [],
      presets: [{ name: schemaName }],
    },
    null,
    2,
  );

  const content = `{% stylesheet %}
${ir.css}{% endstylesheet %}

${writeHtmlMarkup(ir.root)}

{% schema %}
${schema}
{% endschema %}
`;

  return {
    framework: "shopify",
    mode: "component",
    files: [
      {
        path: `sections/compoforge-${ir.slug}.liquid`,
        content,
        language: "liquid",
      },
    ],
    warnings,
  };
}

export const shopifyGenerator: FrameworkGenerator = {
  framework: "shopify",
  starter: false,
  generate: generateShopifySection,
};
