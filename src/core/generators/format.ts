import { GenerationError } from "./types";

/**
 * Formatting doubles as validation: each parser rejects output that is not
 * syntactically valid for its language, so a malformed export fails here
 * instead of reaching the user. Prettier is loaded on demand so the editor
 * bundle only pays for it when an export is generated.
 */
export type FormatParser = "html" | "css" | "typescript" | "vue" | "angular";

type PrettierModule = typeof import("prettier/standalone");

let prettierPromise: Promise<{
  prettier: PrettierModule;
  plugins: unknown[];
}> | null = null;

function loadPrettier() {
  prettierPromise ??= Promise.all([
    import("prettier/standalone"),
    import("prettier/plugins/html"),
    import("prettier/plugins/postcss"),
    import("prettier/plugins/typescript"),
    import("prettier/plugins/estree"),
  ]).then(([prettier, html, postcss, typescript, estree]) => ({
    prettier,
    plugins: [html, postcss, typescript, estree],
  }));
  return prettierPromise;
}

const PARSER_LABEL: Record<FormatParser, string> = {
  html: "HTML",
  css: "CSS",
  typescript: "TypeScript",
  vue: "Vue",
  angular: "Angular template",
};

/**
 * Format `source` with `parser`. Throws `GenerationError("invalid-output")` with
 * the parser's message if the source is not valid for that language.
 */
export async function formatSource(
  source: string,
  parser: FormatParser,
  path: string,
): Promise<string> {
  const { prettier, plugins } = await loadPrettier();
  try {
    return await prettier.format(source, {
      parser,
      plugins: plugins as never[],
      printWidth: 80,
      singleQuote: false,
      semi: true,
      tabWidth: 2,
    });
  } catch (error) {
    const reason =
      error instanceof Error ? error.message.split("\n")[0] : "unknown error";
    throw new GenerationError(
      "invalid-output",
      `${path} is not valid ${PARSER_LABEL[parser]}: ${reason}`,
    );
  }
}
