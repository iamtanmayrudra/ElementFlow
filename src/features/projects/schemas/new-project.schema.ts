import { z } from "zod";
import { FRAMEWORKS } from "@/core/schema/framework";

export const newProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters.")
    .max(60, "Project name must be 60 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(200, "Description must be 200 characters or fewer."),
  frameworks: z
    .array(z.enum(FRAMEWORKS))
    .min(1, "Select at least one export target."),
});

export type NewProjectInput = z.infer<typeof newProjectSchema>;
