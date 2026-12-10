"use client";

import type { CSSProperties, ReactNode } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { SiteFooter } from "@/components/layout/site-footer";
import { useSidebarCollapsed } from "@/components/layout/sidebar-state";
import { Topbar } from "@/components/layout/topbar";
import { cn } from "@/lib/utils";

const EXPANDED_WIDTH = "16rem";
const COLLAPSED_WIDTH = "4.5rem";

interface AppShellProps {
  children: ReactNode;
  userName: string;
  userEmail: string;
  /** "wide" gives tools such as the export page more room than regular pages. */
  width?: "contained" | "wide";
}

/**
 * Frame for signed-in pages: header, collapsible sidebar and footer around the
 * page content. The sidebar width is a CSS variable so the content offset and
 * the sidebar always change together.
 */
export function AppShell({
  children,
  userName,
  userEmail,
  width = "contained",
}: AppShellProps) {
  const [collapsed, setCollapsed] = useSidebarCollapsed();

  return (
    <div
      style={
        {
          "--sidebar-width": collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH,
        } as CSSProperties
      }
      className="flex flex-1 flex-col transition-[padding-left] duration-200 motion-reduce:transition-none lg:pl-(--sidebar-width)"
    >
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
      <Topbar userName={userName} userEmail={userEmail} />
      <main
        className={cn(
          "mx-auto w-full flex-1 space-y-8 px-4 py-8 sm:px-6",
          width === "wide" ? "max-w-[96rem]" : "max-w-6xl",
        )}
      >
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
