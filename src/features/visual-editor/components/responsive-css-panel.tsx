"use client";

import { useState } from "react";
import { Check, ChevronUp, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateResponsiveCss } from "@/core/responsive/responsive-css";
import { useEditorStore } from "../store/editor-store-context";
import { selectDocument } from "../store/editor.store";

function CssOutput() {
  const document = useEditorStore(selectDocument);
  const [copied, setCopied] = useState(false);
  const css = generateResponsiveCss(document);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(css);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be denied; the text stays selectable in the panel.
    }
  };

  return (
    <div className="relative border-t bg-surface">
      <Button
        variant="ghost"
        size="sm"
        className="absolute right-2 top-2"
        onClick={copy}
        disabled={css === ""}
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {copied ? "Copied" : "Copy"}
      </Button>
      <pre
        tabIndex={0}
        aria-label="Generated responsive CSS"
        className="max-h-64 overflow-auto p-3 pr-24 font-mono text-xs leading-relaxed"
      >
        {css === "" ? "/* No styles yet. */" : css}
      </pre>
    </div>
  );
}

/**
 * Read-only view of the CSS the document compiles to, including the
 * `max-width` media queries for each breakpoint. Collapsed by default; the
 * CSS is only generated while the panel is open.
 */
export function ResponsiveCssPanel() {
  const [open, setOpen] = useState(false);
  const widths = useEditorStore((s) => s.history.present.breakpoints);

  return (
    <section aria-label="Responsive CSS" className="shrink-0 bg-surface">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="responsive-css-output"
        onClick={() => setOpen(!open)}
        className="flex h-9 w-full items-center gap-2 border-t px-4 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronUp
          className={open ? "size-4 rotate-180" : "size-4"}
          aria-hidden="true"
        />
        Responsive CSS
        <span className="font-normal tabular-nums">
          @media (max-width: {widths.tablet}px) · ({widths.mobile}px)
        </span>
      </button>
      <div id="responsive-css-output" hidden={!open}>
        {open ? <CssOutput /> : null}
      </div>
    </section>
  );
}
