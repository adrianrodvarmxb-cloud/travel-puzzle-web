import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { tailHighlights } from "./worker-tail";

describe("REQ-12265: el resumen público del registro", () => {
  it("REQ-12265: no deja parámetros, tokens ni correos", () => {
    const token = "Ab3dEf6hIj9lMn2pQr5tUv8x";
    const out = tailHighlights([JSON.stringify({
      outcome: "exception",
      event: { request: { method: "GET", url: `https://x.mx/reserva/${token}?firma=secreta123` }, response: { status: 500 } },
      logs: [{ level: "error", message: [`fallo para ana@ejemplo.com en /r?t=abc123 con ${token}`] }],
      exceptions: [{ name: "Error", message: `token ${token}` }],
    })]).join("\n");
    expect(out).toContain("/reserva/:id");
    for (const x of [token, "secreta123", "ana@ejemplo.com", "abc123"]) expect(out).not.toContain(x);
  });
  it("REQ-12265: el registro crudo se borra antes de subir la evidencia, aunque el resumen falle", () => {
    const yml = readFileSync(".github/workflows/deploy-cloudflare.yml", "utf8");
    const borrar = yml.indexOf("rm -f smoke-evidencia/*.jsonl");
    expect(borrar).toBeGreaterThan(0);
    expect(borrar).toBeLessThan(yml.indexOf("Evidencia de la prueba de humo"));
  });
});
