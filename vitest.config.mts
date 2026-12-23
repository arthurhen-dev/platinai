import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true, alias: { "server-only": new URL("./tests/empty.ts", import.meta.url).pathname } },
  test: { include: ["tests/**/*.test.ts"] },
});
