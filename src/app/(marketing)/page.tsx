import Link from "next/link";
import { Blocks, Code2, Smartphone, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FRAMEWORKS, FRAMEWORK_LABELS } from "@/core/schema/framework";
import { APP_DESCRIPTION, APP_TAGLINE } from "@/lib/constants";

const FEATURES = [
  {
    icon: Blocks,
    title: "One visual editor",
    body: "Drag elements onto a canvas and fine-tune them in a properties panel. AI-generated and hand-built components open in the same editor.",
  },
  {
    icon: Smartphone,
    title: "Responsive by design",
    body: "Breakpoint overrides live in the component itself, so desktop, tablet and mobile stay in sync.",
  },
  {
    icon: Code2,
    title: "Multi-framework export",
    body: "A single universal document feeds dedicated generators for every framework you ship to.",
  },
  {
    icon: Sparkles,
    title: "AI-assisted starting points",
    body: "Describe a component in plain language and refine the validated result visually.",
  },
] as const;

export default function MarketingPage() {
  return (
    <main>
      <section className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6 sm:py-28">
        <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-6xl">
          {APP_TAGLINE}
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-pretty text-lg text-muted-foreground">
          {APP_DESCRIPTION}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/dashboard" className={buttonVariants({ size: "lg" })}>
            Open the workspace
          </Link>
          <Link
            href="/templates"
            className={buttonVariants({ size: "lg", variant: "secondary" })}
          >
            Browse templates
          </Link>
        </div>
        <ul
          aria-label="Supported export targets"
          className="mt-10 flex flex-wrap justify-center gap-2 text-sm text-muted-foreground"
        >
          {FRAMEWORKS.map((framework) => (
            <li
              key={framework}
              className="rounded-full border bg-surface px-3 py-1"
            >
              {FRAMEWORK_LABELS[framework]}
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="features-heading"
        className="mx-auto max-w-6xl px-4 pb-24 sm:px-6"
      >
        <h2 id="features-heading" className="sr-only">
          Features
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <Card className="h-full p-6">
                <Icon className="size-5 text-primary" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{body}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
