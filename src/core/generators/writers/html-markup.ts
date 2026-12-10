import { escapeMarkup } from "../escape";
import { VOID_TAGS, type IRAttr, type IRElement } from "../ir";

const INDENT = "  ";

function attributeText(attr: IRAttr): string {
  return attr.value === true
    ? attr.name
    : `${attr.name}="${escapeMarkup(attr.value)}"`;
}

/**
 * Markup for HTML-like targets (HTML, Vue and Angular templates, Shopify
 * Liquid, Laravel Blade). All text and attribute values are escaped by
 * `escapeMarkup`, so no template engine sees user text as code.
 */
export function writeHtmlMarkup(element: IRElement, depth = 0): string {
  const pad = INDENT.repeat(depth);
  if (element.icon) return `${pad}${element.icon.svg}`;

  const attrs = element.attrs.map((a) => ` ${attributeText(a)}`).join("");
  const open = `<${element.tag}${attrs}>`;
  if (VOID_TAGS.has(element.tag)) return `${pad}${open}`;

  const close = `</${element.tag}>`;
  if (element.children.length === 0) {
    const text = element.text === undefined ? "" : escapeMarkup(element.text);
    return `${pad}${open}${text}${close}`;
  }

  const inner = element.children
    .map((child) => writeHtmlMarkup(child, depth + 1))
    .join("\n");
  return `${pad}${open}\n${inner}\n${pad}${close}`;
}
