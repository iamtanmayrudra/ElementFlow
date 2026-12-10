import Link from "next/link";
import { PublicHeader } from "@/components/layout/public-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PublicHeader />
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <p className="text-sm font-medium text-primary">404</p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Page not found
        </h1>
        <p className="max-w-sm text-muted-foreground">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link href="/dashboard" className={buttonVariants()}>
          Go to dashboard
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
