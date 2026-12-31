import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { RECORRIDOS } from "./recorrido";

describe("REQ-10934: recorrido de compra en preview", () => {
  it("REQ-10934: ningún paso envía formularios (no solicita, no escribe a proveedores, no cobra)", () => {
    for (const r of RECORRIDOS) for (const p of r.pasos) expect(p).not.toMatch(/submit|button|form/i);
  });

  it("REQ-10934: el humo del PR corre el recorrido con capturas", () => {
    expect(readFileSync(".github/workflows/prueba-humo.yml", "utf8")).toContain("src/scripts/recorrido.ts");
  });
});
