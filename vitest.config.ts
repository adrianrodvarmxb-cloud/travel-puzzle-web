import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: { environment: "node", include: ["src/**/*.test.ts", "gateway/**/*.test.js"], globalSetup: ["tests/setup/prisma-cliente.ts"] /* REQ-11394 */ },
});
