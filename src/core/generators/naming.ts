const FALLBACK_SLUG = "component";
const FALLBACK_PASCAL = "CompoForgeComponent";
const MAX_SLUG_LENGTH = 40;

/** Lowercase, hyphen-separated file-safe name. Never empty, never starts with a digit. */
export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, "");
  if (slug === "") return FALLBACK_SLUG;
  return /^[a-z]/.test(slug) ? slug : `c-${slug}`;
}

/** PascalCase identifier usable as a component name in every target. */
export function pascalCase(name: string): string {
  const words = name
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  const joined = words.join("").slice(0, MAX_SLUG_LENGTH);
  if (joined === "") return FALLBACK_PASCAL;
  return /^[A-Za-z]/.test(joined) ? joined : `C${joined}`;
}
