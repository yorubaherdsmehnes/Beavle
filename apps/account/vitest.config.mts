import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const p = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

// @beavle/* packages resolve through the npm workspace links; only "server-only" and "@/" need aliases.
export default defineConfig({
  test: { environment: "node", include: ["src/**/*.test.ts"] },
  resolve: {
    alias: [
      { find: "server-only", replacement: p("./src/test-stubs/server-only.ts") },
      { find: /^@\//, replacement: p("./src/") },
    ],
  },
});
