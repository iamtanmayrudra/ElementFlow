"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  FRAMEWORKS,
  FRAMEWORK_LABELS,
  MVP_FRAMEWORKS,
  type Framework,
} from "@/core/schema/framework";
import { newProjectSchema } from "../schemas/new-project.schema";

type FieldErrors = Partial<
  Record<"name" | "description" | "frameworks", string>
>;

export function NewProjectForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const toast = useToast();

  function handleSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);

    const result = newProjectSchema.safeParse({
      name: data.get("name"),
      description: data.get("description") ?? "",
      frameworks: data.getAll("frameworks"),
    });

    if (!result.success) {
      const fieldErrors: FieldErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0];
        if (
          (key === "name" || key === "description" || key === "frameworks") &&
          !fieldErrors[key]
        ) {
          fieldErrors[key] = issue.message;
        }
      }
      setErrors(fieldErrors);
      toast.error("Check the highlighted fields and try again.");
      return;
    }

    // Persistence arrives in Phase 8; for now validate and acknowledge only.
    setErrors({});
    toast.info(
      `“${result.data.name}” is valid, but saving projects is not available yet — persistence arrives in a later phase.`,
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-xl space-y-6">
      <div className="space-y-2">
        <Label htmlFor="name">Project name</Label>
        <Input
          id="name"
          name="name"
          placeholder="e.g. Marketing Site Kit"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "name-error" : undefined}
        />
        {errors.name ? (
          <p id="name-error" role="alert" className="text-sm text-destructive">
            {errors.name}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description (optional)</Label>
        <Textarea
          id="description"
          name="description"
          placeholder="What will this project contain?"
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={
            errors.description ? "description-error" : undefined
          }
        />
        {errors.description ? (
          <p
            id="description-error"
            role="alert"
            className="text-sm text-destructive"
          >
            {errors.description}
          </p>
        ) : null}
      </div>

      <fieldset
        className="space-y-3"
        aria-describedby={errors.frameworks ? "frameworks-error" : undefined}
      >
        <legend className="text-sm font-medium">Export targets</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {FRAMEWORKS.map((framework: Framework) => (
            <label
              key={framework}
              className="flex cursor-pointer items-center gap-2 rounded-md border bg-surface px-3 py-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary-soft"
            >
              <input
                type="checkbox"
                name="frameworks"
                value={framework}
                defaultChecked={MVP_FRAMEWORKS.includes(framework)}
                className="size-4 accent-(--primary)"
              />
              {FRAMEWORK_LABELS[framework]}
            </label>
          ))}
        </div>
        {errors.frameworks ? (
          <p
            id="frameworks-error"
            role="alert"
            className="text-sm text-destructive"
          >
            {errors.frameworks}
          </p>
        ) : null}
      </fieldset>

      <div className="flex items-center gap-3">
        <Button type="submit">Create project</Button>
        <Link href="/projects" className={buttonVariants({ variant: "ghost" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
