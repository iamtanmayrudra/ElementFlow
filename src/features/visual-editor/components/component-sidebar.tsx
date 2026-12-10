"use client";

import { useState } from "react";
import { AiAssistantPanel } from "@/features/ai-builder/components/ai-assistant-panel";
import { cn } from "@/lib/utils";
import { ComponentPalette } from "./component-palette";
import { LayersPanel } from "./layers-panel";

const TABS = [
  { id: "components", label: "Components" },
  { id: "layers", label: "Layers" },
  { id: "ai", label: "AI" },
] as const;

type TabId = (typeof TABS)[number]["id"];

/** Left panel: the component palette, the layer tree and the AI assistant. */
export function ComponentSidebar() {
  const [active, setActive] = useState<TabId>("components");

  const move = (delta: 1 | -1) => {
    const index = TABS.findIndex((tab) => tab.id === active);
    const next = TABS[(index + delta + TABS.length) % TABS.length].id;
    setActive(next);
    // Move focus with the selection (automatic activation pattern).
    requestAnimationFrame(() =>
      globalThis.document.getElementById(`left-tab-${next}`)?.focus(),
    );
  };

  return (
    <aside
      aria-label="Components, layers and AI"
      className="flex w-64 shrink-0 flex-col border-r bg-surface"
    >
      <div role="tablist" aria-label="Left panel" className="flex border-b">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`left-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            aria-controls={`left-panel-${tab.id}`}
            tabIndex={active === tab.id ? 0 : -1}
            onClick={() => setActive(tab.id)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                event.preventDefault();
                move(event.key === "ArrowRight" ? 1 : -1);
              }
            }}
            className={cn(
              "flex-1 border-b-2 px-2 py-2.5 text-sm font-medium transition-colors",
              active === tab.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {/* All panels stay mounted so layer expansion and AI drafts survive tab switches. */}
      <div
        id="left-panel-components"
        role="tabpanel"
        aria-labelledby="left-tab-components"
        hidden={active !== "components"}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <ComponentPalette />
      </div>
      <div
        id="left-panel-layers"
        role="tabpanel"
        aria-labelledby="left-tab-layers"
        hidden={active !== "layers"}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <LayersPanel />
      </div>
      <div
        id="left-panel-ai"
        role="tabpanel"
        aria-labelledby="left-tab-ai"
        hidden={active !== "ai"}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <AiAssistantPanel />
      </div>
    </aside>
  );
}
