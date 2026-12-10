import type { Metadata } from "next";
import { PageHeader } from "@/components/feedback/page-header";
import { NewProjectForm } from "@/features/projects/components/new-project-form";

export const metadata: Metadata = { title: "New project" };

export default function NewProjectPage() {
  return (
    <>
      <PageHeader
        title="New project"
        description="Name your project and pick the frameworks you plan to export to."
      />
      <NewProjectForm />
    </>
  );
}
