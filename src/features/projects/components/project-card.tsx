import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FRAMEWORK_LABELS } from "@/core/schema/framework";
import { formatDate } from "@/lib/format";
import type { Project, ProjectStatus } from "../types";

const STATUS: Record<
  ProjectStatus,
  { label: string; variant: "success" | "warning" | "neutral" }
> = {
  active: { label: "Active", variant: "success" },
  draft: { label: "Draft", variant: "warning" },
  archived: { label: "Archived", variant: "neutral" },
};

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const { label, variant } = STATUS[status];
  return <Badge variant={variant}>{label}</Badge>;
}

export function ProjectCard({ project }: { project: Project }) {
  return (
    <Card className="relative flex h-full flex-col transition-shadow focus-within:shadow-md hover:shadow-md">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <CardTitle>
            {/* The stretched link makes the whole card clickable with one tab stop. */}
            <Link
              href={`/projects/${project.id}`}
              className="rounded-sm after:absolute after:inset-0 after:content-['']"
            >
              {project.name}
            </Link>
          </CardTitle>
          <ProjectStatusBadge status={project.status} />
        </div>
        <p className="text-sm text-muted-foreground">{project.description}</p>
      </CardHeader>
      <CardContent className="mt-auto space-y-3">
        <ul className="flex flex-wrap gap-1.5" aria-label="Export targets">
          {project.frameworks.map((framework) => (
            <li key={framework}>
              <Badge variant="primary">{FRAMEWORK_LABELS[framework]}</Badge>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          {project.componentCount} components · Updated{" "}
          {formatDate(project.updatedAt)}
        </p>
      </CardContent>
    </Card>
  );
}
