import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

const wf = readFileSync(".github/workflows/prueba-cobro-stripe.yml", "utf8");
const y = parse(wf) as { on: { workflow_dispatch: { inputs: Record<string, { default?: string }> } }; jobs: Record<string, { steps: { uses?: string; run?: string; name?: string }[] }> };
const steps = Object.values(y.jobs).flatMap((j) => j.steps);

describe("REQ-11089: el workflow de la prueba de cobro no apunta a producción", () => {
  it("REQ-11089: la URL no tiene valor por omisión", () => {
    expect(y.on.workflow_dispatch.inputs.url.default).toBeUndefined();
  });
});

describe("REQ-11090: la prueba de cobro no publica ids de pago ni capturas en el repo público", () => {
  it("REQ-11090: no sube artefacto", () => {
    expect(steps.some((s) => (s.uses ?? "").startsWith("actions/upload-artifact"))).toBe(false);
  });
  it("REQ-11090: el resumen del run lleva solo la línea del resultado", () => {
    const resumen = steps.find((s) => (s.run ?? "").includes("GITHUB_STEP_SUMMARY"))!.run!;
    expect(resumen).not.toMatch(/cat tmp\/prueba-cobro\/reporte\.md >>/);
    expect(resumen).toContain(String.raw`grep -m1 '^\*\*Resultado'`);
  });
});
