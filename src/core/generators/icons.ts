import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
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
import type { IconName } from "../schema/node-types";

/** The same lucide icons the preview renders, so exports match the editor. */
export const ICON_COMPONENTS: Readonly<Record<IconName, LucideIcon>> = {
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

export interface IconMarkupOptions {
  /** Class list for the svg element (includes the node's class). */
  className: string;
  /** Accessible name; omit for decorative icons. */
  label?: string;
}

/**
 * Static SVG markup for an icon. Produced by React's own renderer, so
 * attribute values (including the label) are escaped correctly.
 */
export function renderIconMarkup(
  name: IconName,
  { className, label }: IconMarkupOptions,
): string {
  return renderToStaticMarkup(
    createElement(ICON_COMPONENTS[name], {
      className,
      "aria-hidden": label ? undefined : true,
      role: label ? "img" : undefined,
      "aria-label": label,
    }),
  );
}
