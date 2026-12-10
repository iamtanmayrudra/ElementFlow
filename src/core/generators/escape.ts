/**
 * Escaping for generated markup. Every text and attribute value is written as
 * numeric character references for the characters that could start markup,
 * or a template directive in any of the supported engines: `<`, `>`, `&`,
 * quotes, backticks, and `{`, `}`, `@` (Vue/Angular interpolation, Liquid and
 * Blade directives). Numeric references render identically in a browser.
 */
const SPECIAL = /[&<>"'`{}@]/g;

export function escapeMarkup(value: string): string {
  return value.replace(SPECIAL, (c) => `&#${c.charCodeAt(0)};`);
}

/** A JavaScript/TypeScript string literal for `value`, using double quotes. */
export function jsStringLiteral(value: string): string {
  return JSON.stringify(value);
}

/** Escape text for use inside a template literal (`...`). */
export function escapeTemplateLiteral(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/\$\{/g, "\\${");
}
