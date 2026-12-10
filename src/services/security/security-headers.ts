export interface HeaderPair {
  key: string;
  value: string;
}

/** Hosts the code view loads Monaco from (see code-editor.tsx and @monaco-editor/react). */
const MONACO_CDN = "https://cdn.jsdelivr.net";

/** Razorpay Checkout for the one-time Pro plan: its script, frame and API calls. */
const RAZORPAY_CHECKOUT = "https://checkout.razorpay.com";
const RAZORPAY_API = "https://api.razorpay.com";

/**
 * Content-Security-Policy. Next.js injects inline scripts for hydration and
 * does not use nonces here, so `'unsafe-inline'` is needed for scripts;
 * development also needs `'unsafe-eval'` for React's debugging helpers and HMR.
 * Everything else is restricted to same-origin, with the Monaco CDN and https
 * images (user-defined image sources) as the only external origins.
 */
export function contentSecurityPolicy(isDevelopment: boolean): string {
  const scriptSources = [
    "'self'",
    "'unsafe-inline'",
    MONACO_CDN,
    RAZORPAY_CHECKOUT,
    ...(isDevelopment ? ["'unsafe-eval'"] : []),
  ];
  return [
    "default-src 'self'",
    `script-src ${scriptSources.join(" ")}`,
    `style-src 'self' 'unsafe-inline' ${MONACO_CDN}`,
    `font-src 'self' data: ${MONACO_CDN}`,
    "img-src 'self' data: https:",
    `connect-src 'self' ${RAZORPAY_API} ${RAZORPAY_CHECKOUT}${isDevelopment ? " ws:" : ""}`,
    `frame-src ${RAZORPAY_CHECKOUT} ${RAZORPAY_API}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaders(isDevelopment: boolean): HeaderPair[] {
  return [
    {
      key: "Content-Security-Policy",
      value: contentSecurityPolicy(isDevelopment),
    },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: `camera=(), microphone=(), geolocation=(), payment=(self "${RAZORPAY_CHECKOUT}" "${RAZORPAY_API}"), usb=()`,
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
}
