import Link from "next/link";
import { Brand } from "@/components/layout/brand";
import { buttonVariants } from "@/components/ui/button";

/** Header for pages outside the signed-in workspace (marketing, sign-in, errors). */
export function PublicHeader() {
  return (
    <header className="shrink-0 border-b bg-surface">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Brand />
        <nav aria-label="Account" className="flex items-center gap-2">
          <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
            Sign in
          </Link>
          <Link href="/register" className={buttonVariants()}>
            Get started
          </Link>
        </nav>
      </div>
    </header>
  );
}
