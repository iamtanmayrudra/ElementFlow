import {
  ICON_NAMES,
  INPUT_TYPES,
  type NodeType,
} from "@/core/schema/node-types";

export interface PropFieldConfig {
  key: string;
  label: string;
  kind: "text" | "textarea" | "number" | "select" | "checkbox" | "lines" | "image-source";
  /** Value types for select fields whose options are numbers (e.g. heading level). */
  numeric?: boolean;
  options?: readonly string[];
  /** Optional props are removed from the node when left blank. */
  optional?: boolean;
  placeholder?: string;
  hint?: string;
}

const NAME_FIELD: PropFieldConfig = {
  key: "name",
  label: "Field name",
  kind: "text",
  optional: true,
  placeholder: "email",
  hint: "Used as the form field's name attribute.",
};

/** Content controls shown in the inspector for each node type. */
export const PROP_FIELDS: Record<NodeType, readonly PropFieldConfig[]> = {
  section: [],
  container: [],
  flex: [],
  grid: [],
  card: [],
  divider: [],
  heading: [
    { key: "text", label: "Text", kind: "text" },
    {
      key: "level",
      label: "Level",
      kind: "select",
      numeric: true,
      options: ["1", "2", "3", "4", "5", "6"],
      hint: "Heading level for document structure; size is set under Typography.",
    },
  ],
  paragraph: [{ key: "text", label: "Text", kind: "textarea" }],
  button: [{ key: "label", label: "Label", kind: "text" }],
  link: [
    { key: "text", label: "Text", kind: "text" },
    {
      key: "href",
      label: "Link target",
      kind: "text",
      placeholder: "https://example.com",
      hint: "http(s), mailto:, tel:, /path or #anchor.",
    },
    { key: "newTab", label: "Open in a new tab", kind: "checkbox" },
  ],
  image: [
    {
      key: "src",
      label: "Image",
      kind: "image-source",
      placeholder: "https://…",
      hint: "Upload an image, choose one you already uploaded, or paste an https URL.",
    },
    {
      key: "alt",
      label: "Alt text",
      kind: "text",
      hint: "Describe the image; leave blank if it is purely decorative.",
    },
  ],
  icon: [
    { key: "name", label: "Icon", kind: "select", options: ICON_NAMES },
    {
      key: "label",
      label: "Accessible label",
      kind: "text",
      optional: true,
      hint: "Leave blank for decorative icons.",
    },
  ],
  badge: [{ key: "text", label: "Text", kind: "text" }],
  input: [
    { key: "label", label: "Label", kind: "text" },
    {
      key: "inputType",
      label: "Input type",
      kind: "select",
      options: INPUT_TYPES,
    },
    { key: "placeholder", label: "Placeholder", kind: "text", optional: true },
    NAME_FIELD,
  ],
  textarea: [
    { key: "label", label: "Label", kind: "text" },
    { key: "rows", label: "Rows", kind: "number" },
    { key: "placeholder", label: "Placeholder", kind: "text", optional: true },
    NAME_FIELD,
  ],
  checkbox: [
    { key: "label", label: "Label", kind: "text" },
    { key: "checked", label: "Checked by default", kind: "checkbox" },
    NAME_FIELD,
  ],
  accordion: [
    { key: "title", label: "Title", kind: "text" },
    { key: "open", label: "Open by default", kind: "checkbox" },
  ],
  select: [
    { key: "label", label: "Label", kind: "text" },
    {
      key: "options",
      label: "Options",
      kind: "lines",
      hint: "One option per line.",
    },
    NAME_FIELD,
  ],
};
