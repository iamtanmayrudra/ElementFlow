import { z } from "zod";

// Whitespace and control characters have no place in a stored URL; rejecting
// them also blocks tricks like "java\nscript:".
const FORBIDDEN_CHARS = /[\u0000- \u007f]/;

function hasForbiddenChars(value: string): boolean {
  return FORBIDDEN_CHARS.test(value);
}

/** Absolute-path (`/x`), but not protocol-relative (`//host`). */
function isSiteRelative(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//");
}

/** Allowed link targets: http(s), mailto, tel, site-relative paths and fragments. */
export function isSafeHref(value: string): boolean {
  if (value.length === 0 || value.length > 2048 || hasForbiddenChars(value)) {
    return false;
  }
  if (value.startsWith("#") || isSiteRelative(value)) return true;
  return /^(https?:\/\/|mailto:|tel:)/i.test(value);
}

/** Allowed image sources: https and site-relative paths only. */
export function isSafeImageSrc(value: string): boolean {
  if (value.length === 0 || value.length > 2048 || hasForbiddenChars(value)) {
    return false;
  }
  return isSiteRelative(value) || /^https:\/\//i.test(value);
}

export const safeHrefSchema = z
  .string()
  .refine(isSafeHref, "Must be an http(s), mailto, tel, relative or # link.");

export const safeImageSrcSchema = z
  .string()
  .refine(isSafeImageSrc, "Must be an https URL or a site-relative path.");
