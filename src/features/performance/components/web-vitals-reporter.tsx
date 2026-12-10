"use client";

import { useReportWebVitals } from "next/web-vitals";

/** Next.js also reports its own timings; only the Core Web Vitals are collected. */
const CORE_METRICS = new Set(["CLS", "FCP", "INP", "LCP", "TTFB"]);

/**
 * Sends Core Web Vitals to `/api/vitals`. Uses `sendBeacon` where available so
 * the report survives page unload; failures are ignored because monitoring must
 * never affect the page.
 */
export function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    if (!CORE_METRICS.has(metric.name)) return;
    const body = JSON.stringify({
      name: metric.name,
      value: metric.value,
      rating: metric.rating,
      id: metric.id,
    });
    try {
      if (navigator.sendBeacon?.("/api/vitals", body)) return;
      void fetch("/api/vitals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // Monitoring is best effort.
    }
  });
  return null;
}
