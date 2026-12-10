"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { WorkspaceNav } from "@/components/layout/workspace-nav";
import { APP_TAGLINE } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

function CollapseToggle({ collapsed, onToggle }: SidebarProps) {
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const label = collapsed ? "Expand sidebar" : "Collapse sidebar";
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={!collapsed}
      aria-controls="app-sidebar"
      aria-label={label}
      title={label}
      className="flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}

/**
 * Desktop sidebar. Collapsed, it shrinks to an icon rail; mobile uses
 * MobileNav. The toggle sits at the top so it never ends up under floating
 * page chrome in the bottom corner.
 */
export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  return (
    <aside
      id="app-sidebar"
      aria-label="Workspace sidebar"
      data-collapsed={collapsed}
      className={cn(
        "fixed inset-y-0 left-0 z-30 hidden w-(--sidebar-width) flex-col overflow-hidden border-r bg-surface py-4 transition-[width] duration-200 motion-reduce:transition-none lg:flex",
        collapsed ? "px-2" : "px-4",
      )}
    >
      <div
        className={cn(
          "flex h-(--topbar-height) items-center",
          collapsed ? "justify-center" : "justify-between px-1",
        )}
      >
        <Brand href="/dashboard" compact={collapsed} />
        {collapsed ? null : (
          <CollapseToggle collapsed={collapsed} onToggle={onToggle} />
        )}
      </div>

      {collapsed ? (
        <div className="flex justify-center">
          <CollapseToggle collapsed={collapsed} onToggle={onToggle} />
        </div>
      ) : null}

      <div className="mt-2 flex-1 overflow-y-auto overflow-x-hidden">
        <WorkspaceNav collapsed={collapsed} />
      </div>

      {collapsed ? null : (
        <p className="px-3 pt-4 text-xs text-muted-foreground">{APP_TAGLINE}</p>
      )}
    </aside>
  );
}
