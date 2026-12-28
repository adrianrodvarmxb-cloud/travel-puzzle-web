// npx vitest run src/ops/dependencias-criticas.test.ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const lock = JSON.parse(readFileSync("package-lock.json", "utf8")) as { packages: Record<string, { version?: string }> };
const min = (nombre: string, base: string) =>
  expect(lock.packages[`node_modules/${nombre}`]?.version?.localeCompare(base, "en", { numeric: true })).toBeGreaterThanOrEqual(0);

describe("REQ-12237: avisos críticos de librerías", () => {
  it("REQ-12237: happy-dom y vite quedan en versiones sin el aviso crítico", () => {
    min("happy-dom", "21.0.4");
    min("vite", "7.3.8");
  });
});
