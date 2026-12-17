// REQ-11299 (incidente 17-12-2026: en 24 h el workflow corrió 3 veces en vez de cada hora; GitHub descarta corridas
// programadas). La lectura de Gmail de proveedores no depende de un solo cron: dos minutos por hora y cada push a main.
// npx vitest run src/ops/gmail-proveedores-workflow.test.ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const wf = readFileSync(".github/workflows/gmail-proveedores.yml", "utf8");
const on = wf.slice(wf.indexOf("\non:"), wf.indexOf("\npermissions:"));

describe("REQ-11299: Gmail de proveedores corre aunque GitHub descarte un cron", () => {
  it("REQ-11299: dos minutos por hora en el horario hábil (L–V 8–19 CDMX)", () => {
    expect(on).toContain('- cron: "23,53 14-23 * * 1-5"');
    expect(on).toContain('- cron: "23,53 0-1 * * 2-6"');
  });

  it("REQ-11299: también corre con cada push a main y a mano", () => {
    expect(on).toMatch(/push:\s*\n\s*branches: \[main\]/);
    expect(on).toContain("workflow_dispatch:");
  });

  it("REQ-11299: no se pisa consigo mismo ni cancela la corrida en curso (la lectura es idempotente por Message-ID)", () => {
    expect(wf).toMatch(/group: gmail-proveedores/);
    expect(wf).toMatch(/cancel-in-progress: false/);
  });

  it("REQ-11299: permisos mínimos: solo lee el repo", () => {
    const perm = wf.slice(wf.indexOf("\npermissions:"), wf.indexOf("\nconcurrency:"));
    expect(perm).toMatch(/contents: read/);
    expect(perm).not.toMatch(/write/);
  });
});
