import type { Metadata } from "next";
import Link from "next/link";
import { FolderKanban, Plus } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { buttonVariants } from "@/components/ui/button";
import { ProjectGrid } from "@/features/projects/components/project-grid";
import { getProjects } from "@/features/projects/services/projects.service";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const projects = await getProjects();

  return (
    <>
      <PageHeader
        title="Projects"
        description="Group related components and choose where they export."
        actions={
          <Link href="/projects/new" className={buttonVariants()}>
            <Plus aria-hidden="true" />
            New project
          </Link>
        }
      />
      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban />}
          title="No projects yet"
          description="Create your first project to start building components."
          action={
            <Link href="/projects/new" className={buttonVariants()}>
              Create project
            </Link>
          }
        />
      ) : (
        <ProjectGrid projects={projects} />
      )}
    </>
  );
}
