import type { ComponentDocument } from "../schema/component.schema";
import type { Framework } from "../schema/framework";

export interface GeneratedFile {
  /** Path relative to the export root, always with forward slashes. */
  path: string;
  content: string;
  language:
    | "html"
    | "css"
    | "typescript"
    | "tsx"
    | "vue"
    | "liquid"
    | "php"
    | "json"
    | "markdown";
}

/**
 * A feature that cannot be expressed faithfully in the target. Generators
 * report these instead of silently producing different behaviour.
 */
export interface GenerationWarning {
  code:
    | "no-behaviour"
    | "link-disabled"
    | "image-disabled"
    | "shopify-static"
    | "name-truncated";
  message: string;
  nodeId?: string;
}

export type ExportMode = "component" | "starter";

export interface GenerationResult {
  framework: Framework;
  mode: ExportMode;
  files: GeneratedFile[];
  warnings: GenerationWarning[];
}

/** Thrown when generated output fails its target's parser or a structural check. */
export class GenerationError extends Error {
  readonly code: "unsupported" | "invalid-output";

  constructor(code: GenerationError["code"], message: string) {
    super(message);
    this.name = "GenerationError";
    this.code = code;
  }
}

/**
 * Framework adapter (blueprint section 10). Adapters receive a document that has
 * already passed `parseComponentDocument`; they must not re-interpret raw input.
 */
export interface FrameworkGenerator {
  framework: Framework;
  /** Whether a starter project (runnable scaffold) can be generated. */
  readonly starter: boolean;
  generate(document: ComponentDocument): Promise<GenerationResult>;
  generateStarter?(document: ComponentDocument): Promise<GenerationResult>;
}
