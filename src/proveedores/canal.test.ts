// REQ-11302: el punto único que reusa el hilo de reservas sin API (proceso «reservas»). Expediente INVENTADO.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { revisarCanal } from "./canal";
import { parsearExpediente } from "./lib/expediente";

const FIRMADO = parsearExpediente(readFileSync("tests/fixtures/proveedores/expediente-canales-firmado.md", "utf8"));

describe("REQ-11302: revisarCanal (hook para reservas sin API)", () => {
  it("REQ-11302: reservas al correo de reservas del convenio firmado pasa y trae el texto para «Lo que revisé»", async () => {
    const r = await revisarCanal({ expediente: async () => FIRMADO }, "rutas", { proceso: "reservas", para: ["reservas@rutas-inventadas.example"], cc: ["adrianrodvar@travelpuzzle.com.mx"] });
    expect(r.resultado.ok).toBe(true);
    expect(r.texto).toContain("• Canal para reservas: autorizado según convenio v3.1 firmado (en vigor desde 4 dic 2026).");
  });
  it("REQ-11302: sin expedientes, sin expediente o con R2 caído, bloquea (nunca lanza)", async () => {
    expect((await revisarCanal(undefined, "rutas", { proceso: "reservas", para: ["x@y.example"] })).resultado.ok).toBe(false);
    expect((await revisarCanal({ expediente: async () => null }, "rutas", { proceso: "reservas", para: ["x@y.example"] })).resultado.ok).toBe(false);
    const caido = await revisarCanal({ expediente: async () => { throw new Error("R2 500"); } }, "rutas", { proceso: "reservas", para: ["x@y.example"] });
    expect(caido.resultado).toEqual({ ok: false, bloqueos: ["no pude leer el expediente en R2; confírmalo antes de enviar"] });
  });
});
