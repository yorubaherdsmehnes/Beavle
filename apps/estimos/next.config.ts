import path from "node:path";
import type { NextConfig } from "next";

// The browser only ever talks to this site (the /api/engine proxy); it must never be able to reach the engine API or
// anything else directly. These directives restrict connections, forms, framing and plugins only, so they cannot break
// Next's own scripts or styles. Production only: the dev server needs its hot-reload socket.
const CSP = "connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // @beavle/* workspace packages export raw TypeScript, so Next must compile them.
  transpilePackages: ["@beavle/config", "@beavle/types", "@beavle/auth"],
  // Pin the Turbopack root to the monorepo root so it can resolve workspace packages outside apps/estimos.
  turbopack: { root: path.join(__dirname, "../..") },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
          ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: CSP }] : []),
        ],
      },
    ];
  },
};

export default nextConfig;
