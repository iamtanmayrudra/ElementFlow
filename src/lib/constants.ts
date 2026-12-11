export const APP_NAME = "CompoForge";
export const APP_TAGLINE = "Design once. Build everywhere.";
export const APP_DESCRIPTION =
  "AI-assisted visual website component builder with multi-framework code export.";

export type NavItem = {
  label: string;
  href: string;
  /** Lucide icon name, resolved in the navigation component. */
  icon: "dashboard" | "projects" | "components" | "assets" | "templates" | "plan" | "settings";
};

export const WORKSPACE_NAV: readonly NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: "dashboard" },
  { label: "Projects", href: "/projects", icon: "projects" },
  { label: "Components", href: "/components", icon: "components" },
  { label: "Assets", href: "/assets", icon: "assets" },
  { label: "Templates", href: "/templates", icon: "templates" },
  { label: "Plan", href: "/plan", icon: "plan" },
  { label: "Settings", href: "/settings", icon: "settings" },
];
