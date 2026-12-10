import { jsStringLiteral } from "../escape";
import { VOID_TAGS, type IRAttr, type IRElement } from "../ir";
import { pascalCase } from "../naming";

const INDENT = "  ";

/** HTML attribute names that differ in JSX. */
const JSX_ATTRIBUTE_NAMES: Readonly<Record<string, string>> = {
  class: "className",
  checked: "defaultChecked",
  referrerpolicy: "referrerPolicy",
};

/** Import alias for a lucide icon component, so it cannot shadow a component name. */
export function lucideAlias(iconName: string): string {
  return `Lucide${pascalCase(iconName)}`;
}

function attributeText(attr: IRAttr): string {
  const name = JSX_ATTRIBUTE_NAMES[attr.name] ?? attr.name;
  return attr.value === true
    ? `${name}={true}`
    : `${name}={${jsStringLiteral(attr.value)}}`;
}

function iconText(element: IRElement, pad: string): string {
  const icon = element.icon!;
  const className = element.attrs.find((a) => a.name === "class");
  const classProp =
    className && className.value !== true
      ? ` className={${jsStringLiteral(className.value)}}`
      : "";
  const a11y = icon.label
    ? ` role={"img"} aria-label={${jsStringLiteral(icon.label)}}`
    : " aria-hidden={true}";
  return `${pad}<${lucideAlias(icon.name)}${classProp}${a11y} />`;
}

/** Markup for React: JSX attribute names, string literals in braces. */
export function writeJsxMarkup(element: IRElement, depth = 0): string {
  const pad = INDENT.repeat(depth);
  if (element.icon) return iconText(element, pad);

  const attrs = element.attrs.map((a) => ` ${attributeText(a)}`).join("");
  const tag = element.tag;
  if (VOID_TAGS.has(tag)) return `${pad}<${tag}${attrs} />`;

  if (element.children.length === 0) {
    const text =
      element.text === undefined ? "" : `{${jsStringLiteral(element.text)}}`;
    return `${pad}<${tag}${attrs}>${text}</${tag}>`;
  }

  const inner = element.children
    .map((child) => writeJsxMarkup(child, depth + 1))
    .join("\n");
  return `${pad}<${tag}${attrs}>\n${inner}\n${pad}</${tag}>`;
}
