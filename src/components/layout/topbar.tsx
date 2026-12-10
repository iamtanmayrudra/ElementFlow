import Link from "next/link";
import { Plus } from "lucide-react";
import { MobileNav } from "@/components/layout/mobile-nav";
import { buttonVariants } from "@/components/ui/button";
import { UserMenu } from "@/features/auth/components/user-menu";

type TopbarProps = {
  userName: string;
  userEmail: string;
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function Topbar({ userName, userEmail }: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-(--topbar-height) items-center gap-3 border-b bg-surface/90 px-4 backdrop-blur sm:px-6">
      <MobileNav />
      <div className="ml-auto flex items-center gap-3">
        <Link href="/projects/new" className={buttonVariants({ size: "sm" })}>
          <Plus aria-hidden="true" />
          New project
        </Link>
        <UserMenu
          userName={userName}
          userEmail={userEmail}
          initials={initials(userName)}
        />
      </div>
    </header>
  );
}
