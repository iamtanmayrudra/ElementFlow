"use client";

import { useRef } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/layout/brand";
import { WorkspaceNav } from "@/components/layout/workspace-nav";

/**
 * Off-canvas navigation for small screens. A native modal <dialog> provides
 * focus trapping, Escape-to-close and background inertness without extra code.
 */
export function MobileNav() {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const open = () => dialogRef.current?.showModal();
  const close = () => dialogRef.current?.close();

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        aria-label="Open navigation menu"
        onClick={open}
      >
        <Menu />
      </Button>
      <dialog
        ref={dialogRef}
        aria-label="Navigation menu"
        className="m-0 h-full max-h-none w-72 max-w-[85vw] bg-surface p-4 text-surface-foreground shadow-xl backdrop:bg-black/50"
        onClick={(event) => {
          // Clicks on the backdrop target the dialog element itself.
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="mb-6 flex items-center justify-between">
          <Brand href="/dashboard" />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close navigation menu"
            onClick={close}
          >
            <X />
          </Button>
        </div>
        <WorkspaceNav onNavigate={close} />
      </dialog>
    </>
  );
}
