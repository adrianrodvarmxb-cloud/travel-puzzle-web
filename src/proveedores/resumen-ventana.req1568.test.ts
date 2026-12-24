// REQ-1568: «sin plantilla aprobada, solo dentro de la ventana de 24 h». La ventana la aplica el puente de avisos de Mila
// (zoefel-mila, src/avisos/puente.js): fuera de ventana y sin plantilla del negocio responde 502 «fuera_de_ventana_sin_plantilla».
// Aquí se prueba el lado del sitio con el `avisar` real de deps.ts: ese 502 queda como error del número, no se reintenta
// ni sale por otro canal. Solo se sustituye la base (Prisma) y la red (fetch); la lógica de deps.ts y resumen.ts es la real.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ getPrisma: () => ({}) }));

import { proveedoresDeps } from "./deps";
import { mandarResumen } from "./resumen";
import type { ProveedoresRepo } from "./repository";

const repo = {
  todos: async () => [], mensajesDesde: async () => [], documentosDesde: async () => [],
} as unknown as ProveedoresRepo;

afterEach(() => { vi.unstubAllGlobals(); });

describe("REQ-1568: resumen semanal fuera de la ventana de 24 h", () => {
  it("REQ-1568: sin plantilla aprobada, si el puente responde fuera_de_ventana el número queda en errores y no se reintenta ni se manda por otro canal", async () => {
    const llamadas: { url: string; numero: string; plantilla: string }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      const b = JSON.parse(String(init.body));
      llamadas.push({ url, numero: b.numero, plantilla: b.plantilla });
      // El segundo número está fuera de la ventana y el negocio no tiene plantilla aprobada; los otros dos, dentro.
      return b.numero === "5215550000002"
        ? new Response(JSON.stringify({ error: "fuera_de_ventana_sin_plantilla" }), { status: 502 })
        : new Response(JSON.stringify({ ok: true }), { status: 200 });
    }));
    const deps = proveedoresDeps({ MILA_AVISOS_URL: "https://mila.test/api/avisos", MILA_AVISOS_SECRET: "x", RESEND_API_KEY: "" });
    const r = await mandarResumen({ repo, avisar: deps.avisar, hoy: "2026-11-09T15:00:00Z", destinos: ["5215550000001", "5215550000002", "5215536490320"] });
    expect(r.enviados).toBe(2);
    expect(r.errores).toEqual(["5215550000002: avisos 502"]);
    // Una sola llamada por número (sin reintento) y todas al puente de avisos de Mila (sin otro canal: ni correo ni otra URL).
    expect(llamadas.map((l) => l.numero)).toEqual(["5215550000001", "5215550000002", "5215536490320"]);
    expect(new Set(llamadas.map((l) => l.url))).toEqual(new Set(["https://mila.test/api/avisos"]));
    expect(llamadas.every((l) => l.plantilla === "resumen_proveedores")).toBe(true);
  });
});
