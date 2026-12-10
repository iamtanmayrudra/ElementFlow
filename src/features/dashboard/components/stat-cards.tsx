import { Card } from "@/components/ui/card";
import type { ProjectStats } from "@/features/projects/services/projects.service";

export function StatCards({ stats }: { stats: ProjectStats }) {
  const items = [
    { label: "Projects", value: stats.totalProjects },
    { label: "Active projects", value: stats.activeProjects },
    { label: "Components", value: stats.totalComponents },
    { label: "Export targets in use", value: stats.exportTargets },
  ];

  return (
    <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <Card key={item.label} className="p-5">
          <dt className="text-sm text-muted-foreground">{item.label}</dt>
          <dd className="mt-1 text-3xl font-semibold tracking-tight">
            {item.value}
          </dd>
        </Card>
      ))}
    </dl>
  );
}
