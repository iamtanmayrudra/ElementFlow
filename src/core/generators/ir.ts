import type { ComponentDocument } from "../schema/component.schema";
import type { ComponentNode } from "../schema/node.schema";
import {
  NODE_DEFINITIONS,
  type IconName,
  type NodeType,
} from "../schema/node-types";
import { isSafeHref, isSafeImageSrc } from "../schema/url";
import {
  generateResponsiveCss,
  nodeClassName,
} from "../responsive/responsive-css";
import { renderIconMarkup } from "./icons";
import { pascalCase, slugify } from "./naming";
import type { GenerationWarning } from "./types";

/**
 * Intermediate representation (blueprint section 10). Every framework adapter
 * renders this tree, so the mapping from document nodes to elements, the
 * warnings and the stylesheet are defined once.
 */

export interface IRAttr {
  name: string;
  /** `true` renders a boolean attribute (e.g. `checked`). */
  value: string | true;
}

export interface IRElement {
  nodeId: string;
  type: NodeType;
  tag: string;
  attrs: IRAttr[];
  text?: string;
  /** Present for icon nodes: the element is an svg, not a tag. */
  icon?: { name: IconName; label?: string; svg: string };
  children: IRElement[];
}

export interface IR {
  name: string;
  slug: string;
  pascalName: string;
  /** Responsive stylesheet with token references resolved. */
  css: string;
  root: IRElement;
  warnings: GenerationWarning[];
  /** Distinct icon names used, sorted (for React imports). */
  icons: IconName[];
}

/** Elements written without a closing tag. */
export const VOID_TAGS: ReadonlySet<string> = new Set(["img", "hr", "input"]);

/** Interactive node types: exported as static markup, without behaviour. */
const INTERACTIVE_TYPES: ReadonlySet<NodeType> = new Set([
  "button",
  "input",
  "textarea",
  "checkbox",
  "select",
]);

/** Same values as the preview's accordion summary (component-registry). */
const SUMMARY_DECLARATIONS = [
  "cursor: pointer;",
  "padding: 16px 20px;",
  "font-weight: 600;",
];

/** Same values as the preview's form-control style (component-registry). */
const CONTROL_DECLARATIONS = [
  "font: inherit;",
  "width: 100%;",
  "box-sizing: border-box;",
  "padding: 8px 10px;",
  "border: 1px solid #d1d5db;",
  "border-radius: 6px;",
  "background: #ffffff;",
  "color: #111827;",
];

function propsOf(node: ComponentNode): Record<string, unknown> {
  const definition = NODE_DEFINITIONS[node.type];
  const parsed = definition.propsSchema.safeParse(node.props);
  return parsed.success ? parsed.data : definition.defaultProps;
}

interface BuildContext {
  warnings: GenerationWarning[];
  icons: Set<IconName>;
  /** Class names of form controls that receive the control style. */
  controlClasses: string[];
  /** Class names of accordion summaries that receive the summary style. */
  summaryClasses: string[];
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

function build(node: ComponentNode, ctx: BuildContext): IRElement {
  const cls = nodeClassName(node.id);
  const props = propsOf(node);
  const children = node.children.map((child) => build(child, ctx));
  const base = { nodeId: node.id, type: node.type, children };
  const classAttr: IRAttr = { name: "class", value: cls };

  const named = optionalString(props.name);
  const nameAttr: IRAttr[] = named ? [{ name: "name", value: named }] : [];
  const placeholder = optionalString(props.placeholder);
  const placeholderAttr: IRAttr[] = placeholder
    ? [{ name: "placeholder", value: placeholder }]
    : [];

  switch (node.type) {
    case "section":
      return { ...base, tag: "section", attrs: [classAttr] };
    case "container":
    case "flex":
    case "grid":
    case "card":
      return { ...base, tag: "div", attrs: [classAttr] };

    case "heading":
      return {
        ...base,
        tag: `h${Math.min(Math.max(Number(props.level), 1), 6)}`,
        attrs: [classAttr],
        text: String(props.text),
      };

    case "paragraph":
      return {
        ...base,
        tag: "p",
        attrs: [classAttr],
        text: String(props.text),
      };

    case "button":
      return {
        ...base,
        tag: "button",
        attrs: [classAttr, { name: "type", value: "button" }],
        text: String(props.label),
      };

    case "link": {
      const href = String(props.href);
      const newTab = props.newTab === true;
      if (!isSafeHref(href)) {
        ctx.warnings.push({
          code: "link-disabled",
          message: "A link has an unsafe address and was exported without one.",
          nodeId: node.id,
        });
        return {
          ...base,
          tag: "a",
          attrs: [classAttr],
          text: String(props.text),
        };
      }
      return {
        ...base,
        tag: "a",
        attrs: [
          classAttr,
          { name: "href", value: href },
          ...(newTab
            ? [
                { name: "target", value: "_blank" },
                { name: "rel", value: "noopener noreferrer" },
              ]
            : []),
        ],
        text: String(props.text),
      };
    }

    case "image": {
      const src = String(props.src);
      if (!isSafeImageSrc(src)) {
        ctx.warnings.push({
          code: "image-disabled",
          message:
            "An image has an unsafe source and was exported as a placeholder.",
          nodeId: node.id,
        });
        return { ...base, tag: "span", attrs: [classAttr] };
      }
      return {
        ...base,
        tag: "img",
        attrs: [
          classAttr,
          { name: "src", value: src },
          { name: "alt", value: String(props.alt) },
          { name: "loading", value: "lazy" },
          { name: "decoding", value: "async" },
          { name: "referrerpolicy", value: "no-referrer" },
        ],
      };
    }

    case "icon": {
      const name = props.name as IconName;
      const label = optionalString(props.label);
      ctx.icons.add(name);
      return {
        ...base,
        tag: "svg",
        attrs: [classAttr],
        icon: {
          name,
          label,
          svg: renderIconMarkup(name, { className: cls, label }),
        },
      };
    }

    case "accordion": {
      // Native <details>: expands and collapses in the browser with no script.
      const summaryClass = `${cls}-summary`;
      ctx.summaryClasses.push(summaryClass);
      return {
        ...base,
        tag: "details",
        attrs: [
          classAttr,
          ...(props.open === true ? [{ name: "open", value: true as const }] : []),
        ],
        children: [
          {
            nodeId: node.id,
            type: node.type,
            tag: "summary",
            attrs: [{ name: "class", value: summaryClass }],
            text: String(props.title),
            children: [],
          },
          ...children,
        ],
      };
    }

    case "badge":
      return {
        ...base,
        tag: "span",
        attrs: [classAttr],
        text: String(props.text),
      };

    case "divider":
      return { ...base, tag: "hr", attrs: [classAttr] };

    case "input": {
      const controlClass = `${cls}-control`;
      ctx.controlClasses.push(controlClass);
      return {
        ...base,
        tag: "label",
        attrs: [classAttr],
        children: [
          {
            nodeId: node.id,
            type: node.type,
            tag: "span",
            attrs: [],
            text: String(props.label),
            children: [],
          },
          {
            nodeId: node.id,
            type: node.type,
            tag: "input",
            attrs: [
              { name: "class", value: controlClass },
              { name: "type", value: String(props.inputType) },
              ...nameAttr,
              ...placeholderAttr,
            ],
            children: [],
          },
        ],
      };
    }

    case "textarea": {
      const controlClass = `${cls}-control`;
      ctx.controlClasses.push(controlClass);
      return {
        ...base,
        tag: "label",
        attrs: [classAttr],
        children: [
          {
            nodeId: node.id,
            type: node.type,
            tag: "span",
            attrs: [],
            text: String(props.label),
            children: [],
          },
          {
            nodeId: node.id,
            type: node.type,
            tag: "textarea",
            attrs: [
              { name: "class", value: controlClass },
              { name: "rows", value: String(props.rows) },
              ...nameAttr,
              ...placeholderAttr,
            ],
            text: "",
            children: [],
          },
        ],
      };
    }

    case "checkbox":
      return {
        ...base,
        tag: "label",
        attrs: [classAttr],
        children: [
          {
            nodeId: node.id,
            type: node.type,
            tag: "input",
            attrs: [
              { name: "type", value: "checkbox" },
              ...(props.checked === true
                ? [{ name: "checked", value: true as const }]
                : []),
              ...nameAttr,
            ],
            children: [],
          },
          {
            nodeId: node.id,
            type: node.type,
            tag: "span",
            attrs: [],
            text: String(props.label),
            children: [],
          },
        ],
      };

    case "select": {
      const controlClass = `${cls}-control`;
      ctx.controlClasses.push(controlClass);
      const options = Array.isArray(props.options)
        ? props.options.map(String)
        : [];
      return {
        ...base,
        tag: "label",
        attrs: [classAttr],
        children: [
          {
            nodeId: node.id,
            type: node.type,
            tag: "span",
            attrs: [],
            text: String(props.label),
            children: [],
          },
          {
            nodeId: node.id,
            type: node.type,
            tag: "select",
            attrs: [{ name: "class", value: controlClass }, ...nameAttr],
            children: options.map((option) => ({
              nodeId: node.id,
              type: node.type,
              tag: "option",
              attrs: [],
              text: option,
              children: [],
            })),
          },
        ],
      };
    }
  }
}

function collectInteractive(node: ComponentNode): boolean {
  if (INTERACTIVE_TYPES.has(node.type)) return true;
  return node.children.some(collectInteractive);
}

export function buildIR(document: ComponentDocument): IR {
  const ctx: BuildContext = {
    warnings: [],
    icons: new Set(),
    controlClasses: [],
    summaryClasses: [],
  };
  const root = build(document.root, ctx);

  if (collectInteractive(document.root)) {
    ctx.warnings.unshift({
      code: "no-behaviour",
      message:
        "Buttons and form controls are exported as static markup. No click, submit or validation logic is generated; add it in your application.",
    });
  }

  const controlCss =
    ctx.controlClasses.length > 0
      ? [
          `${ctx.controlClasses.map((c) => `.${c}`).join(",\n")} {`,
          ...CONTROL_DECLARATIONS.map((d) => `  ${d}`),
          "}",
        ].join("\n")
      : "";

  const summaryCss =
    ctx.summaryClasses.length > 0
      ? [
          `${ctx.summaryClasses.map((c) => `.${c}`).join(",\n")} {`,
          ...SUMMARY_DECLARATIONS.map((d) => `  ${d}`),
          "}",
        ].join("\n")
      : "";

  const css = [generateResponsiveCss(document).trimEnd(), controlCss, summaryCss]
    .filter(Boolean)
    .join("\n\n");

  return {
    name: document.name,
    slug: slugify(document.name),
    pascalName: pascalCase(document.name),
    css: css === "" ? "" : `${css}\n`,
    root,
    warnings: ctx.warnings,
    icons: [...ctx.icons].sort(),
  };
}
