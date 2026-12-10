import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/feedback/page-header";
import { EmptyState } from "@/components/feedback/empty-state";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { FRAMEWORK_LABELS } from "@/core/schema/framework";
import { ProjectStatusBadge } from "@/features/projects/components/project-card";
import {
  getProject,
  getProjectIds,
} from "@/features/projects/services/projects.service";
import { formatDate } from "@/lib/format";

// Pre-render known projects so they are static under Cache Components.
export async function generateStaticParams() {
  const ids = await getProjectIds();
  return ids.map((projectId) => ({ projectId }));
}

export async function generateMetadata({
  params,
}: PageProps<"/projects/[projectId]">): Promise<Metadata> {
  const { projectId } = await params;
  const project = await getProject(projectId);
  return { title: project?.name ?? "Project" };
}

function BackLink() {
  return (
    <Link
      href="/projects"
      className="inline-flex items-center gap-1 rounded-sm text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      All projects
    </Link>
  );
}

function ProjectFallback() {
  return (
    <>
      <BackLink />
      <div
        role="status"
        aria-label="Loading project"
        className="h-24 animate-pulse rounded-xl bg-muted"
      />
    </>
  );
}

// `params` is URL data: read it inside Suspense so the shell is shared across
// every project id (Partial Prefetching).
async function ProjectContent({
  params,
}: {
  params: PageProps<"/projects/[projectId]">["params"];
}) {
  const { projectId } = await params;
  const project = await getProject(projectId);
  if (!project) notFound();

  return (
    <>
      <BackLink />
      <PageHeader
        title={project.name}
        description={project.description}
        actions={<ProjectStatusBadge status={project.status} />}
      />
      <ul aria-label="Export targets" className="flex flex-wrap gap-2">
        {project.frameworks.map((framework) => (
          <li key={framework}>
            <Badge variant="primary">{FRAMEWORK_LABELS[framework]}</Badge>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        {project.componentCount} components · Updated{" "}
        {formatDate(project.updatedAt)}
      </p>
      <EmptyState
        title="Component list coming soon"
        description="Components appear here once projects can be saved. Preview a sample component in the canvas meanwhile."
        action={
          <Link
            href="/editor/hero-section"
            className={buttonVariants({ variant: "secondary" })}
          >
            Open sample component
          </Link>
        }
      />
    </>
  );
}

export default function ProjectPage({
  params,
}: PageProps<"/projects/[projectId]">) {
  return (
    <Suspense fallback={<ProjectFallback />}>
      <ProjectContent params={params} />
    </Suspense>
  );
}
