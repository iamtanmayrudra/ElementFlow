import {
  AlignLeft,
  Columns3,
  Grid3x3,
  Heading,
  Image as ImageIcon,
  Link2,
  Minus,
  MousePointerClick,
  PanelTop,
  Pilcrow,
  Shapes,
  Square,
  SquareCheck,
  Tag,
  TextCursorInput,
  ChevronsUpDown,
  ChevronDown,
  RectangleHorizontal,
  type LucideIcon,
} from "lucide-react";
import type { ComponentNode } from "@/core/schema/node.schema";
import {
  NODE_DEFINITIONS,
  type NodeCategory,
  type NodeType,
} from "@/core/schema/node-types";

export const NODE_ICONS: Record<NodeType, LucideIcon> = {
  section: PanelTop,
  container: Square,
  flex: Columns3,
  grid: Grid3x3,
  heading: Heading,
  paragraph: Pilcrow,
  button: MousePointerClick,
  link: Link2,
  image: ImageIcon,
  icon: Shapes,
  card: RectangleHorizontal,
  badge: Tag,
  divider: Minus,
  input: TextCursorInput,
  textarea: AlignLeft,
  checkbox: SquareCheck,
  select: ChevronsUpDown,
  accordion: ChevronDown,
};

export const CATEGORY_LABELS: Record<NodeCategory, string> = {
  layout: "Layout",
  typography: "Typography",
  actions: "Actions",
  media: "Media",
  content: "Content",
  forms: "Forms",
};

export const CATEGORY_ORDER: readonly NodeCategory[] = [
  "layout",
  "typography",
  "actions",
  "media",
  "content",
  "forms",
];

/** The layer name if set, otherwise the node type's label. */
export function getNodeTitle(node: ComponentNode): string {
  return node.name ?? NODE_DEFINITIONS[node.type].label;
}

/** A short excerpt of the node's visible text, if it has any. */
export function getNodePreview(node: ComponentNode): string | null {
  for (const key of ["text", "label"]) {
    const value = node.props[key];
    if (typeof value === "string" && value.trim()) {
      const text = value.trim();
      return text.length > 28 ? `${text.slice(0, 27)}…` : text;
    }
  }
  return null;
}
