import type { Framework } from "@/core/schema/framework";

export type ProjectStatus = "draft" | "active" | "archived";

export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  frameworks: Framework[];
  componentCount: number;
  /** ISO 8601 timestamp. */
  updatedAt: string;
}

export interface ActivityItem {
  id: string;
  message: string;
  projectId: string;
  projectName: string;
  /** ISO 8601 timestamp. */
  at: string;
}
