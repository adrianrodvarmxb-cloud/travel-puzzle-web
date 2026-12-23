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
    it(`REQ-11134: «${nombre}» tiene timeout-minutes entre 5 y 25`, () => {
      const s = steps.find((x) => x.name === nombre);
      expect(s).toBeDefined();
      expect(s!["timeout-minutes"]).toBeGreaterThanOrEqual(5);
      expect(s!["timeout-minutes"]).toBeLessThanOrEqual(25);
    });
  }
});

// INC-037 (15-12-2026): el humo tarda 11–13 min por corrida (13 deploys, con la accesibilidad de REQ-10641) y el tope de
// 15 min cortó dos deploys sin ninguna página en falla (0d0fe452 se regresó solo; 0e81ff4d no publicó). El tope debe
// dejar al menos 5 min sobre la duración típica más alta (13 min) y seguir frenando un humo colgado (REQ-11134).
// 23-12-2026: en los últimos 30 deploys el humo sano llegó a 17.3 min; con 5 de margen, ≥ 22 y ≤ 25.
describe("REQ-11134 (INC-037): el tope deja margen sobre la duración real del humo", () => {
  for (const nombre of ["Prueba de humo (antes de publicar)", "Prueba de humo (producción)"]) {
    it(`REQ-11134: «${nombre}» tiene al menos 22 min de tope (17 min medidos + 5 de margen)`, () => {
      const s = steps.find((x) => x.name === nombre);
      expect(s!["timeout-minutes"]).toBeGreaterThanOrEqual(22);
    });
  }
});
