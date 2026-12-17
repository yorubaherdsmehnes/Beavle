import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets `next dev` serve pages and its HMR socket on custom local hosts such as idraw.beavle.test (see docs/WIRING.md).
  allowedDevOrigins: process.env.NEXT_PUBLIC_LOCAL_DOMAIN ? [`*.${process.env.NEXT_PUBLIC_LOCAL_DOMAIN}`] : [],
  transpilePackages: ["@beavle/config", "@beavle/ui", "@beavle/types", "@beavle/auth", "@beavle/access", "@beavle/analytics"],
  turbopack: { root: path.join(__dirname, "../..") },
  poweredByHeader: false,
  async headers() {
    // The iDRAW editor runs in a same-origin iframe, so SAMEORIGIN (not DENY) for framing.
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
