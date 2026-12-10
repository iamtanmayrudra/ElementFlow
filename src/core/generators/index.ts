import type { ComponentDocument } from "../schema/component.schema";
import {
  FRAMEWORK_LABELS,
  FRAMEWORKS,
  type Framework,
} from "../schema/framework";
import { angularGenerator } from "./angular";
import { htmlGenerator } from "./html";
import { laravelGenerator } from "./laravel";
import { reactGenerator } from "./react";
import { shopifyGenerator } from "./shopify";
import { vueGenerator } from "./vue";
import {
  GenerationError,
  type FrameworkGenerator,
  type GenerationResult,
} from "./types";

export {
  GenerationError,
  type ExportMode,
  type FrameworkGenerator,
  type GeneratedFile,
  type GenerationResult,
  type GenerationWarning,
} from "./types";
export { buildIR, type IR } from "./ir";

export const GENERATORS: Readonly<Record<Framework, FrameworkGenerator>> = {
  html: htmlGenerator,
  react: reactGenerator,
  vue: vueGenerator,
  angular: angularGenerator,
  shopify: shopifyGenerator,
  laravel: laravelGenerator,
};

export interface ExportCapability {
  framework: Framework;
  label: string;
  component: true;
  starter: boolean;
}

/** What each target can export. Every target supports component exports. */
export const EXPORT_CAPABILITIES: readonly ExportCapability[] = FRAMEWORKS.map(
  (framework) => ({
    framework,
    label: FRAMEWORK_LABELS[framework],
    component: true,
    starter: GENERATORS[framework].starter,
  }),
);

/** Generate the component files for `framework`. */
export function generateComponent(
  document: ComponentDocument,
  framework: Framework,
): Promise<GenerationResult> {
  return GENERATORS[framework].generate(document);
}

/** Generate a runnable starter project, where the target has one. */
export async function generateStarter(
  document: ComponentDocument,
  framework: Framework,
): Promise<GenerationResult> {
  const generator = GENERATORS[framework];
  if (!generator.starter || !generator.generateStarter) {
    throw new GenerationError(
      "unsupported",
      `${FRAMEWORK_LABELS[framework]} starter projects are not available yet.`,
    );
  }
  return generator.generateStarter(document);
}
