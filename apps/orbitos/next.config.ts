import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@beavle/config", "@beavle/ui", "@beavle/types", "@beavle/auth", "@beavle/access", "@beavle/analytics"],
  turbopack: { root: path.join(__dirname, "../..") },
};

export default nextConfig;
