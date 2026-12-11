import {
  createElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  ArrowRight,
  Check,
  Globe,
  Heart,
  Mail,
  Shield,
  Star,
  Zap,
  Search,
  User,
  Users,
  Bell,
  Calendar,
  Clock,
  MapPin,
  Phone,
  Lock,
  ShoppingCart,
  CreditCard,
  Download,
  Upload,
  Settings,
  House,
  ThumbsUp,
  TrendingUp,
  Sparkles,
  Camera,
  Cloud,
  type LucideIcon,
} from "lucide-react";
import type { ComponentNode } from "../schema/node.schema";
import type { IconName, NodeType } from "../schema/node-types";
import { isSafeHref, isSafeImageSrc } from "../schema/url";

/**
 * The registry maps every node type to the React element that previews it.
 * Only registered types ever render — a document cannot introduce arbitrary
 * tags, attributes or scripts. All text is rendered as React children (escaped),
 * never as HTML.
 */

export interface RenderArgs {
  node: ComponentNode;
  /** Props that have already passed validation (or the type's defaults). */
  props: Record<string, unknown>;
  style: CSSProperties;
  children: ReactNode;
  /** When false (editor canvas), links do not navigate and controls are inert. */
  interactive: boolean;
}

export type NodeRenderer = (args: RenderArgs) => ReactElement;

const ICONS: Record<IconName, LucideIcon> = {
  star: Star,
  check: Check,
  "arrow-right": ArrowRight,
  mail: Mail,
  heart: Heart,
  zap: Zap,
  shield: Shield,
  globe: Globe,
  search: Search,
  user: User,
  users: Users,
  bell: Bell,
  calendar: Calendar,
  clock: Clock,
  "map-pin": MapPin,
  phone: Phone,
  lock: Lock,
  "shopping-cart": ShoppingCart,
  "credit-card": CreditCard,
  download: Download,
  upload: Upload,
  settings: Settings,
  house: House,
  "thumbs-up": ThumbsUp,
  "trending-up": TrendingUp,
  sparkles: Sparkles,
  camera: Camera,
  cloud: Cloud,
};

const CONTROL_STYLE: CSSProperties = {
  font: "inherit",
  width: "100%",
  boxSizing: "border-box",
  padding: "8px 10px",
  border: "1px solid #d1d5db",
  borderRadius: "6px",
  background: "#ffffff",
  color: "#111827",
};

/** Same values as the generated accordion summary (ir.ts). */
const SUMMARY_STYLE: CSSProperties = {
  cursor: "pointer",
  padding: "16px 20px",
  fontWeight: 600,
};

function dataAttrs(node: ComponentNode) {
  return { "data-node-id": node.id, "data-node-type": node.type } as const;
}

function layout(Tag: "section" | "div"): NodeRenderer {
  function renderLayout({ node, style, children }: RenderArgs) {
    return createElement(Tag, { ...dataAttrs(node), style }, children);
  }
  return renderLayout;
}

const HEADING_TAGS = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

export const COMPONENT_REGISTRY: Readonly<Record<NodeType, NodeRenderer>> = {
  section: layout("section"),
  container: layout("div"),
  flex: layout("div"),
  grid: layout("div"),
  card: layout("div"),

  heading: ({ node, props, style }) => {
    const level = Number(props.level);
    const tag = HEADING_TAGS[Math.min(Math.max(level, 1), 6) - 1];
    return createElement(
      tag,
      { ...dataAttrs(node), style },
      String(props.text),
    );
  },

  paragraph: ({ node, props, style }) => (
    <p {...dataAttrs(node)} style={style}>
      {String(props.text)}
    </p>
  ),

  button: ({ node, props, style, interactive }) => (
    <button
      {...dataAttrs(node)}
      type="button"
      style={style}
      tabIndex={interactive ? undefined : -1}
    >
      {String(props.label)}
    </button>
  ),

  link: ({ node, props, style, interactive }) => {
    const href = String(props.href);
    // Re-check at render time: never emit an unsafe URL even if validation was skipped.
    const navigable = interactive && isSafeHref(href);
    return (
      <a
        {...dataAttrs(node)}
        style={style}
        href={navigable ? href : undefined}
        target={navigable && props.newTab === true ? "_blank" : undefined}
        rel={
          navigable && props.newTab === true ? "noopener noreferrer" : undefined
        }
      >
        {String(props.text)}
      </a>
    );
  },

  image: ({ node, props, style }) => {
    const src = String(props.src);
    if (!isSafeImageSrc(src))
      return <span {...dataAttrs(node)} style={style} />;
    return (
      // Plain <img>: sources are user-defined and cannot be optimised by next/image.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        {...dataAttrs(node)}
        src={src}
        alt={String(props.alt)}
        style={style}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
      />
    );
  },

  icon: ({ node, props, style }) => {
    const Icon = ICONS[props.name as IconName] ?? Star;
    const label =
      typeof props.label === "string" && props.label ? props.label : null;
    return (
      <Icon
        {...dataAttrs(node)}
        style={style}
        aria-hidden={label ? undefined : true}
        aria-label={label ?? undefined}
        role={label ? "img" : undefined}
      />
    );
  },

  badge: ({ node, props, style }) => (
    <span {...dataAttrs(node)} style={style}>
      {String(props.text)}
    </span>
  ),

  divider: ({ node, style }) => <hr {...dataAttrs(node)} style={style} />,

  input: ({ node, props, style, interactive }) => (
    <label {...dataAttrs(node)} style={style}>
      <span>{String(props.label)}</span>
      <input
        type={String(props.inputType)}
        name={typeof props.name === "string" ? props.name : undefined}
        placeholder={
          typeof props.placeholder === "string" ? props.placeholder : undefined
        }
        readOnly={!interactive}
        tabIndex={interactive ? undefined : -1}
        style={CONTROL_STYLE}
      />
    </label>
  ),

  textarea: ({ node, props, style, interactive }) => (
    <label {...dataAttrs(node)} style={style}>
      <span>{String(props.label)}</span>
      <textarea
        rows={Number(props.rows)}
        name={typeof props.name === "string" ? props.name : undefined}
        placeholder={
          typeof props.placeholder === "string" ? props.placeholder : undefined
        }
        readOnly={!interactive}
        tabIndex={interactive ? undefined : -1}
        style={{ ...CONTROL_STYLE, resize: "vertical" }}
      />
    </label>
  ),

  checkbox: ({ node, props, style, interactive }) => (
    <label {...dataAttrs(node)} style={style}>
      <input
        type="checkbox"
        name={typeof props.name === "string" ? props.name : undefined}
        defaultChecked={props.checked === true}
        disabled={!interactive}
      />
      <span>{String(props.label)}</span>
    </label>
  ),

  select: ({ node, props, style, interactive }) => {
    const options = Array.isArray(props.options)
      ? props.options.map(String)
      : [];
    return (
      <label {...dataAttrs(node)} style={style}>
        <span>{String(props.label)}</span>
        <select
          name={typeof props.name === "string" ? props.name : undefined}
          disabled={!interactive}
          style={CONTROL_STYLE}
        >
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
    );
  },

  accordion: ({ node, props, style, children }) => (
    // The key changes with the "open" prop, so toggling it in the inspector
    // remounts the panel in its new state; clicks on the summary still work.
    <details
      key={String(props.open === true)}
      {...dataAttrs(node)}
      style={style}
      open={props.open === true}
    >
      <summary style={SUMMARY_STYLE}>{String(props.title)}</summary>
      {children}
    </details>
  ),
};
