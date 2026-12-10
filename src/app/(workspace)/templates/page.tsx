import type { Metadata } from "next";
import { LayoutTemplate } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";

export const metadata: Metadata = { title: "Templates" };

export default function TemplatesPage() {
  return (
    <>
      <PageHeader
        title="Templates"
        description="Start from a ready-made component layout."
      />
      <EmptyState
        icon={<LayoutTemplate />}
        title="Templates are on the way"
        description="The starter template library ships after the visual editor and universal component schema are in place."
      />
    </>
  );
}
