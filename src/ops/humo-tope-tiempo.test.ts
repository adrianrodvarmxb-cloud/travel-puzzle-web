// REQ-11134: las pruebas de humo del deploy tienen tope de tiempo (6-12-2026: la de producción de 18c61141 quedó colgada
// más de 45 min y frenó la cola de publicación con la retención en tarjeta detrás).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

const y = parse(readFileSync(".github/workflows/deploy-cloudflare.yml", "utf8")) as {
  jobs: Record<string, { steps: { name?: string; "timeout-minutes"?: number }[] }>;
};
const steps = Object.values(y.jobs).flatMap((j) => j.steps);

describe("REQ-11134: tope de tiempo en las pruebas de humo del deploy", () => {
  for (const nombre of ["Prueba de humo (antes de publicar)", "Prueba de humo (producción)"]) {
    it(`REQ-11134: «${nombre}» tiene timeout-minutes entre 5 y 20`, () => {
      const s = steps.find((x) => x.name === nombre);
      expect(s).toBeDefined();
      expect(s!["timeout-minutes"]).toBeGreaterThanOrEqual(5);
      expect(s!["timeout-minutes"]).toBeLessThanOrEqual(20);
    });
  }
});
