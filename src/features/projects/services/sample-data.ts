import type { ActivityItem, Project } from "../types";

/**
 * Static sample data used until persistence exists (Phase 8). Access it only
 * through `projects.service.ts` so the swap to a real API stays local.
 */
export const SAMPLE_PROJECTS: readonly Project[] = [
  {
    id: "marketing-site",
    name: "Marketing Site Kit",
    description:
      "Hero sections, pricing tables and CTA banners for the public website.",
    status: "active",
    frameworks: ["html", "react"],
    componentCount: 14,
    updatedAt: "2026-12-05T14:20:00Z",
  },
  {
    id: "storefront-ui",
    name: "Storefront UI",
    description:
      "Product cards, cart drawer and promo banners for a Shopify theme.",
    status: "active",
    frameworks: ["shopify", "html"],
    componentCount: 9,
    updatedAt: "2026-12-03T09:05:00Z",
  },
  {
    id: "admin-dashboard",
    name: "Admin Dashboard",
    description:
      "Data tables, stat tiles and filter bars for an internal tool.",
    status: "draft",
    frameworks: ["react", "vue", "angular"],
    componentCount: 6,
    updatedAt: "2026-11-28T17:45:00Z",
  },
  {
    id: "docs-components",
    name: "Docs Components",
    description:
      "Callouts, code blocks and navigation for developer documentation.",
    status: "draft",
    frameworks: ["react"],
    componentCount: 4,
    updatedAt: "2026-11-20T11:30:00Z",
  },
  {
    id: "legacy-landing",
    name: "Legacy Landing Pages",
    description: "Archived campaign layouts kept for reference.",
    status: "archived",
    frameworks: ["html", "laravel"],
    componentCount: 11,
    updatedAt: "2026-09-14T08:00:00Z",
  },
];

export const SAMPLE_ACTIVITY: readonly ActivityItem[] = [
  {
    id: "act-1",
    message: "Updated the “Pricing table” component",
    projectId: "marketing-site",
    projectName: "Marketing Site Kit",
    at: "2026-12-05T14:20:00Z",
  },
  {
    id: "act-2",
    message: "Exported “Product card” as Shopify Liquid",
    projectId: "storefront-ui",
    projectName: "Storefront UI",
    at: "2026-12-03T09:05:00Z",
  },
  {
    id: "act-3",
    message: "Added the “Filter bar” component",
    projectId: "admin-dashboard",
    projectName: "Admin Dashboard",
    at: "2026-11-28T17:45:00Z",
  },
  {
    id: "act-4",
    message: "Created the project",
    projectId: "docs-components",
    projectName: "Docs Components",
    at: "2026-11-20T11:30:00Z",
  },
];
