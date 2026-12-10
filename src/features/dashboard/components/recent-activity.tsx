import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format";
import type { ActivityItem } from "@/features/projects/types";

export function RecentActivity({ items }: { items: ActivityItem[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent activity</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0"
            >
              <p className="text-sm">{item.message}</p>
              <p className="text-xs text-muted-foreground">
                <Link
                  href={`/projects/${item.projectId}`}
                  className="rounded-sm font-medium text-primary hover:underline"
                >
                  {item.projectName}
                </Link>{" "}
                · {formatDate(item.at)}
              </p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
