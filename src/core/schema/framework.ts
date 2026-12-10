/** Export targets supported by the code-generation engine. */
export const FRAMEWORKS = [
  "html",
  "react",
  "vue",
  "angular",
  "shopify",
  "laravel",
] as const;

export type Framework = (typeof FRAMEWORKS)[number];

export const FRAMEWORK_LABELS: Record<Framework, string> = {
  html: "HTML/CSS/JS",
  react: "React",
  vue: "Vue",
  angular: "Angular",
  shopify: "Shopify Liquid",
  laravel: "Laravel Blade",
};

/** Targets planned for the MVP; the rest follow once the core model is stable. */
export const MVP_FRAMEWORKS: readonly Framework[] = ["html", "react"];
