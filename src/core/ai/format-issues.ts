import type { z } from "zod";

const MAX_ISSUES = 8;

/**
 * Compact, model-readable list of validation problems ("path: message"),
 * used both in repair prompts and in logs. Bounded so a huge invalid output
 * cannot blow up the next prompt.
 */
export function formatIssues(error: z.ZodError | { message: string }): string {
  if (!("issues" in error)) return error.message;

  const lines = error.issues.slice(0, MAX_ISSUES).map((issue) => {
    const path = issue.path.map((part) => String(part)).join(".");
    return `- ${path || "(root)"}: ${issue.message}`;
  });
  const hidden = error.issues.length - lines.length;
  if (hidden > 0) lines.push(`- ...and ${hidden} more problems.`);
  return lines.join("\n");
}
