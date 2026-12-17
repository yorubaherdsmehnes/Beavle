import path from "node:path";
import type { NextConfig } from "next";

// PostHog reverse proxy (first-party route so ad blockers don't drop events).
const region = process.env.NEXT_PUBLIC_POSTHOG_REGION === "eu" ? "eu" : "us";

const nextConfig: NextConfig = {
  // Lets `next dev` serve pages and its HMR socket on custom local hosts such as idraw.beavle.test (see docs/WIRING.md).
  allowedDevOrigins: process.env.NEXT_PUBLIC_LOCAL_DOMAIN ? [`*.${process.env.NEXT_PUBLIC_LOCAL_DOMAIN}`] : [],
  transpilePackages: ["@beavle/config", "@beavle/ui", "@beavle/types", "@beavle/auth", "@beavle/access", "@beavle/analytics"],
  turbopack: { root: path.join(__dirname, "../..") },
  async rewrites() {
    return [
      { source: "/ingest/static/:path*", destination: `https://${region}-assets.i.posthog.com/static/:path*` },
      { source: "/ingest/array/:path*", destination: `https://${region}-assets.i.posthog.com/array/:path*` },
      { source: "/ingest/:path*", destination: `https://${region}.i.posthog.com/:path*` },
    ];
  },
  async redirects() {
    return [
      // The old /homes page now lives at /plots.
      { source: "/homes", destination: "/plots", permanent: true },
      // Two suites were renamed, so their pages moved (EazyBuild kept its slug).
      { source: "/suites/diaspora", destination: "/solutions/jv-desk", permanent: true },
      { source: "/suites/developers", destination: "/solutions/pd-viability", permanent: true },
      // Suites are now Solutions.
      { source: "/suites", destination: "/solutions", permanent: true },
      { source: "/suites/:slug", destination: "/solutions/:slug", permanent: true },
    ];
  },
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
