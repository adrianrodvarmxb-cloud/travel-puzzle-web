// REQ-11468 (INC-040, 16-12-2026): el sync diario de Tangol esperó 20 min a que terminara «Publicar en Cloudflare»
// (corrida 49865372446; el deploy 49864627547 tardó 33 min) y se rindió sin escribir. Lo mismo el 13-12 (49174839951).
// Un deploy ya tarda 30–65 min, así que la espera debe cubrir uno completo y el job debe alcanzar para esperar y correr.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

type Paso = { name?: string; run?: string };
const y = parse(readFileSync(".github/workflows/tangol-sync.yml", "utf8")) as {
  jobs: { diario: { "timeout-minutes": number; steps: Paso[] } };
};
const diario = y.jobs.diario;
const espera = diario.steps.find((s) => s.name === "Esperar a que no haya un deploy en curso");

/** Minutos que espera el paso: vueltas de `seq 1 N` por los segundos del `sleep`. */
function minutosDeEspera(run: string): number {
  const vueltas = Number(/seq 1 (\d+)/.exec(run)?.[1] ?? 0);
  const segundos = Number(/sleep (\d+)/.exec(run)?.[1] ?? 0);
  return (vueltas * segundos) / 60;
}

describe("REQ-11468 (INC-040): el sync diario espera lo que tarda un deploy real", () => {
  it("REQ-11468: la espera al deploy es de al menos 70 min (deploys de 30–65 min) y a lo más 120", () => {
    expect(espera?.run).toBeDefined();
    const m = minutosDeEspera(espera!.run!);
    expect(m).toBeGreaterThanOrEqual(70);
    expect(m).toBeLessThanOrEqual(120);
  });

  it("REQ-11468: el mensaje de error dice los mismos minutos que espera", () => {
    const m = minutosDeEspera(espera!.run!);
    expect(espera!.run).toContain(`después de ${m} minutos`);
  });

  it("REQ-11468: el tope del job alcanza para la espera más ~110 min de corrida (y no pasa el máximo de GitHub, 360)", () => {
    const m = minutosDeEspera(espera!.run!);
    expect(diario["timeout-minutes"]).toBeGreaterThanOrEqual(m + 120);
    expect(diario["timeout-minutes"]).toBeLessThanOrEqual(360);
  });
});
