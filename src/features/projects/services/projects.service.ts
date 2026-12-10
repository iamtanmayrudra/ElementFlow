import type { ActivityItem, Project } from "../types";
import { SAMPLE_ACTIVITY, SAMPLE_PROJECTS } from "./sample-data";

/**
 * Data-access boundary for projects. Currently backed by static sample data;
 * replace the bodies (not the signatures) when the API/database lands.
 */

export async function getProjects(): Promise<Project[]> {
  return [...SAMPLE_PROJECTS].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export async function getProject(id: string): Promise<Project | null> {
  return SAMPLE_PROJECTS.find((project) => project.id === id) ?? null;
}

export async function getProjectIds(): Promise<string[]> {
  return SAMPLE_PROJECTS.map((project) => project.id);
}

export async function getRecentActivity(): Promise<ActivityItem[]> {
  return [...SAMPLE_ACTIVITY];
}

export interface ProjectStats {
  totalProjects: number;
  activeProjects: number;
  totalComponents: number;
  exportTargets: number;
}

export async function getProjectStats(): Promise<ProjectStats> {
  const projects = SAMPLE_PROJECTS.filter((p) => p.status !== "archived");
  return {
    totalProjects: projects.length,
    activeProjects: projects.filter((p) => p.status === "active").length,
    totalComponents: projects.reduce((sum, p) => sum + p.componentCount, 0),
    exportTargets: new Set(projects.flatMap((p) => p.frameworks)).size,
  };
}
