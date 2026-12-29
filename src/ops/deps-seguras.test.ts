import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// REQ-11838
const lock = JSON.parse(readFileSync("package-lock.json", "utf8")) as {
  packages: Record<string, { version?: string }>;
};

const PARCHADAS = { vite: [7, 3, 8], semver: [7, 8, 6] } as const;

describe("dependencias sin fallas conocidas con arreglo compatible", () => {
  for (const [nombre, minima] of Object.entries(PARCHADAS)) {
    it(`REQ-11838: ${nombre} 7.x está en la versión parchada o posterior`, () => {
      const viejas = Object.entries(lock.packages)
        .filter(([ruta]) => ruta.endsWith(`node_modules/${nombre}`))
        .map(([, p]) => p.version ?? "")
        .filter((v) => v.startsWith("7.") && v.localeCompare(minima.join("."), "en", { numeric: true }) < 0);
      expect(viejas).toEqual([]);
    });
  }
});
