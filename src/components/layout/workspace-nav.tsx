"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  Puzzle,
  Image,
  Crown,
  LayoutTemplate,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { WORKSPACE_NAV, type NavItem } from "@/lib/constants";
import { cn } from "@/lib/utils";

const ICONS: Record<NavItem["icon"], LucideIcon> = {
  dashboard: LayoutDashboard,
  projects: FolderKanban,
  components: Puzzle,
  assets: Image,
  plan: Crown,
  templates: LayoutTemplate,
  settings: Settings,
};

type NavListProps = {
  /** Current pathname, or null when it is not yet known (prerender fallback). */
  pathname: string | null;
  onNavigate?: () => void;
  /** Icon-only mode: labels stay for screen readers and as a hover tooltip. */
  collapsed?: boolean;
};

function isActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  // The editor and its export and history pages belong to the component library.
  if (href === "/components" && pathname.startsWith("/editor/")) return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavList({ pathname, onNavigate, collapsed = false }: NavListProps) {
  return (
    <ul className="flex flex-col gap-1">
      {WORKSPACE_NAV.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center rounded-md py-2 text-sm font-medium transition-colors",
                collapsed ? "justify-center px-0" : "gap-3 px-3",
                active
                  ? "bg-primary-soft text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon
                className={cn("shrink-0", collapsed ? "size-5" : "size-4")}
                aria-hidden="true"
              />
              <span className={collapsed ? "sr-only" : undefined}>
                {item.label}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ActiveNavList({
  onNavigate,
  collapsed,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const pathname = usePathname();
  return (
    <NavList
      pathname={pathname}
      onNavigate={onNavigate}
      collapsed={collapsed}
    />
  );
}

/**
 * Primary workspace navigation. `usePathname` may suspend on routes with
 * dynamic params, so it sits behind a Suspense boundary whose fallback renders
 * the same links without the active state.
 */
export function WorkspaceNav({
  onNavigate,
  collapsed = false,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  return (
    <nav aria-label="Primary">
      <Suspense
        fallback={
          <NavList
            pathname={null}
            onNavigate={onNavigate}
            collapsed={collapsed}
          />
        }
      >
        <ActiveNavList onNavigate={onNavigate} collapsed={collapsed} />
      </Suspense>
    </nav>
  );
}
