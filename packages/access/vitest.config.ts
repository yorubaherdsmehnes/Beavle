import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: { environment: "node", include: ["src/**/*.test.ts"] },
  resolve: {
    alias: [{ find: "server-only", replacement: fileURLToPath(new URL("./test-stubs/server-only.ts", import.meta.url)) }],
  },
});
