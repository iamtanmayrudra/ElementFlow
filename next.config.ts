import type { NextConfig } from "next";
import { securityHeaders } from "./src/services/security/security-headers";

const isDevelopment = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders(isDevelopment),
      },
    ];
  },
};

export default nextConfig;
