import { describe, expect, it } from "vitest";
import {
  MAX_VITALS_BODY_BYTES,
  formatWebVitalLog,
  parseWebVitalBody,
} from "@/services/monitoring/web-vitals";
import {
  contentSecurityPolicy,
  securityHeaders,
} from "@/services/security/security-headers";

const valid = { name: "LCP", value: 1234.5678, rating: "good", id: "v4-abc_1" } as const;

describe("web vitals intake", () => {
  it("accepts a well-formed report", () => {
    const result = parseWebVitalBody(JSON.stringify(valid));
    expect(result.ok).toBe(true);
  });

  it("rejects unknown fields, metrics and ratings", () => {
    expect(parseWebVitalBody(JSON.stringify({ ...valid, url: "/x" }))).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(
      parseWebVitalBody(
        JSON.stringify({ ...valid, name: "Next.js-hydration" }),
      ),
    ).toMatchObject({
      ok: false,
    });
    expect(
      parseWebVitalBody(JSON.stringify({ ...valid, rating: "meh" })),
    ).toMatchObject({
      ok: false,
    });
  });

  it("rejects malformed JSON and oversized bodies", () => {
    expect(parseWebVitalBody("{")).toEqual({ ok: false, reason: "malformed" });
    const big = "x".repeat(MAX_VITALS_BODY_BYTES + 1);
    expect(parseWebVitalBody(big)).toEqual({ ok: false, reason: "too-large" });
  });

  it("rejects non-finite and out-of-range values and unsafe ids", () => {
    expect(
      parseWebVitalBody(JSON.stringify({ ...valid, value: -1 })),
    ).toMatchObject({ ok: false });
    expect(
      parseWebVitalBody(JSON.stringify({ ...valid, value: 60_001 })),
    ).toMatchObject({ ok: false });
    expect(
      parseWebVitalBody(JSON.stringify({ ...valid, id: "<script>" })),
    ).toMatchObject({ ok: false });
  });

  it("logs only the metric name, rounded value and rating", () => {
    const line = formatWebVitalLog({ ...valid, value: 1.23456789 });
    expect(JSON.parse(line)).toEqual({
      event: "web-vital",
      name: "LCP",
      value: 1.235,
      rating: "good",
    });
  });
});

describe("security headers", () => {
  const headers = Object.fromEntries(
    securityHeaders(false).map((h) => [h.key, h.value]),
  );

  it("sets the baseline headers", () => {
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["Content-Security-Policy"]).toContain(
      "frame-ancestors 'none'",
    );
  });

  it("does not allow eval in production, but does in development", () => {
    expect(contentSecurityPolicy(false)).not.toContain("'unsafe-eval'");
    expect(contentSecurityPolicy(true)).toContain("'unsafe-eval'");
  });

  it("limits external origins to the Monaco CDN and https images", () => {
    const csp = contentSecurityPolicy(false);
    expect(csp).toContain("https://cdn.jsdelivr.net");
    expect(csp).toContain("img-src 'self' data: https:");
    expect(csp).toContain("object-src 'none'");
  });
});
