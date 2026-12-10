import Link from "next/link";
import { Hammer } from "lucide-react";
import { APP_NAME } from "@/lib/constants";

/** `compact` shows only the logo mark; the name stays available to screen readers. */
export function Brand({
  href = "/",
  compact = false,
}: {
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      title={compact ? APP_NAME : undefined}
      className="flex items-center gap-2 rounded-md font-semibold tracking-tight"
    >
      <span
        aria-hidden="true"
        className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"
      >
        <Hammer className="size-4" />
      </span>
      <span className={compact ? "sr-only" : "text-lg"}>{APP_NAME}</span>
    </Link>
  );
}
