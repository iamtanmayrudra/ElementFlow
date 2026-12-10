import { z } from "zod";

/**
 * Validation for Core Web Vitals reports sent by the browser. Reports are
 * untrusted input: they are size-limited, strictly shaped, and carry no URLs,
 * user input or identifiers beyond a random per-page metric id.
 */

export const MAX_VITALS_BODY_BYTES = 2048;

export const webVitalSchema = z.strictObject({
  name: z.enum(["CLS", "FCP", "INP", "LCP", "TTFB"]),
  value: z.number().finite().min(0).max(60_000),
  rating: z.enum(["good", "needs-improvement", "poor"]),
  id: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9._-]+$/),
});

export type WebVitalReport = z.infer<typeof webVitalSchema>;

export type WebVitalParse =
  | { ok: true; report: WebVitalReport }
  | { ok: false; reason: "too-large" | "malformed" | "invalid" };

export function parseWebVitalBody(text: string): WebVitalParse {
  if (new TextEncoder().encode(text).byteLength > MAX_VITALS_BODY_BYTES) {
    return { ok: false, reason: "too-large" };
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: "malformed" };
  }
  const parsed = webVitalSchema.safeParse(json);
  return parsed.success
    ? { ok: true, report: parsed.data }
    : { ok: false, reason: "invalid" };
}

/** One structured log line per metric, for the platform's log pipeline. */
export function formatWebVitalLog(report: WebVitalReport): string {
  return JSON.stringify({
    event: "web-vital",
    name: report.name,
    value: Math.round(report.value * 1000) / 1000,
    rating: report.rating,
  });
}
