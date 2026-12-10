import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

/** Shown when a component id is neither a built-in sample nor in this account. */
export function ComponentNotFound() {
  return (
    <main className="mx-auto flex h-full max-w-md flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <h1 className="text-xl font-semibold">Component not found</h1>
      <p className="text-sm text-muted-foreground">
        It may have been deleted, or the link is wrong. Components are private to
        the account that created them.
      </p>
      <Link href="/components" className={buttonVariants({ variant: "secondary" })}>
        <ArrowLeft aria-hidden="true" />
        Back to components
      </Link>
    </main>
  );
}
