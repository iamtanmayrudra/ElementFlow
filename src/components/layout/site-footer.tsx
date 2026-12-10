import { APP_NAME, APP_TAGLINE } from "@/lib/constants";
import { cn } from "@/lib/utils";

/**
 * Footer shared by every page. `compact` is a slim single line for full-height
 * tools such as the editor, where vertical space matters.
 */
export function SiteFooter({ compact = false }: { compact?: boolean }) {
  return (
    <footer
      className={cn(
        "shrink-0 border-t bg-surface text-muted-foreground",
        compact ? "h-9 text-xs" : "text-sm",
      )}
    >
      <div
        className={cn(
          "mx-auto flex items-center justify-between gap-4 px-4 sm:px-6",
          compact ? "h-full" : "max-w-6xl py-6",
        )}
      >
        <p>© 2026 {APP_NAME}. All rights reserved.</p>
        <p className="hidden sm:block">{APP_TAGLINE}</p>
      </div>
    </footer>
  );
}
