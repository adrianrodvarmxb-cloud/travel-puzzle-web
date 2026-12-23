// REQ-10670 / REQ-10677 (PO 13-12-2026: «A pero que tambien se envie por whatssapp»): resumen diario de Mila al PO.
// npx vitest run src/proveedores/lib/resumen-diario.test.ts
import { describe, expect, it } from "vitest";
import { esHoraResumenDiario, esLlamadaResumenDiario, textoResumenDiario, tocaResumenDiarioCron, type DatosResumenDiario } from "./resumen-diario";

const base: DatosResumenDiario = {
  fecha: "jue 17 dic",
  respondieron: [], decisiones: [], ventas: { pagados: 0, mxn: 0, retenidos: 0, cancelados: 0 },
  reservas: { nuevas: 0, confirmadas: 0 }, incidencias: [], hoy: [],
};

describe("REQ-10670: hora del resumen diario", () => {
  it("REQ-10670: sale a las 8:00 de México todos los días", () => {
    expect(esHoraResumenDiario("2026-12-17T14:05:00Z")).toBe(true); // jueves 8:05 CDMX
    expect(esHoraResumenDiario("2026-12-19T14:30:00Z")).toBe(true); // sábado
    expect(esHoraResumenDiario("2026-12-20T14:05:00Z")).toBe(true); // domingo (PO 17-12: todos los días)
    expect(esHoraResumenDiario("2026-12-17T15:05:00Z")).toBe(false); // 9:05
  });
});

describe("REQ-10677: texto del resumen diario", () => {
  it("REQ-10677: lleva los 5 bloques cuando hay datos, en orden", () => {
    const t = textoResumenDiario({
      ...base,
      respondieron: [{ proveedor: "Tangol", resumen: "Confirma tarifas 2027" }],
      decisiones: [{ codigo: "B-ABC123", proveedor: "Fantástica China", asunto: "Anexo 4 firmado" }],
      ventas: { pagados: 2, mxn: 3456.5, retenidos: 1, cancelados: 0 },
      reservas: { nuevas: 3, confirmadas: 1 },
      incidencias: ["Gmail de proveedores sin leer desde hace 4 h"],
      hoy: ["Recordatorio a Big Bus"],
    });
    const orden = ["Resumen diario", "Proveedores", "Tus decisiones", "Ventas y reservas", "Incidencias", "Toca dar seguimiento"].map((s) => t.indexOf(s));
    expect(orden.every((i) => i >= 0)).toBe(true);
    expect([...orden].sort((a, b) => a - b)).toEqual(orden);
    expect(t).toContain("Tangol: Confirma tarifas 2027");
    expect(t).toContain("sí B-ABC123");
    expect(t).toContain("$3,457");
  });

  it("REQ-10677: un bloque vacío no sale; ventas y reservas siempre salen (aunque sean 0)", () => {
    const t = textoResumenDiario(base);
    expect(t).not.toContain("Proveedores que escribieron");
    expect(t).not.toContain("Tus decisiones");
    expect(t).not.toContain("Incidencias");
    expect(t).toContain("Ventas y reservas");
    expect(t).toContain("Cobros pagados: 0");
  });

  it("REQ-10677: máximo 5 decisiones y nunca más de lo que admite WhatsApp", () => {
    const decisiones = Array.from({ length: 9 }, (_, i) => ({ codigo: `B-00000${i}`, proveedor: `P${i}`, asunto: "x".repeat(300) }));
    const t = textoResumenDiario({ ...base, decisiones });
    expect((t.match(/sí B-/g) ?? []).length).toBe(5);
    expect(t).toContain("…y 4 más en el panel");
    expect(t.length).toBeLessThanOrEqual(3800);
  });
});

// REQ-10670 (18-12-2026, no llegó el resumen de las 8:00): corre en su propia llamada del cron, sola, a las 8:05 CDMX,
// para que la revisión de proveedores de la hora en punto no la deje sin tiempo.
describe("REQ-10670: el resumen diario tiene su propio turno en el cron", () => {
  it("REQ-10670: toca solo a las 8:05 CDMX (14:05 UTC), una vez al día", () => {
    expect(tocaResumenDiarioCron(new Date("2026-12-18T14:05:00Z"))).toBe(true);
    expect(tocaResumenDiarioCron(new Date("2026-12-18T14:00:00Z"))).toBe(false); // la hora en punto es de la revisión
    expect(tocaResumenDiarioCron(new Date("2026-12-18T14:06:00Z"))).toBe(false);
    expect(tocaResumenDiarioCron(new Date("2026-12-18T15:05:00Z"))).toBe(false);
  });
  it("REQ-10670: la llamada aislada se pide con ?etapa=resumen-diario", () => {
    expect(esLlamadaResumenDiario("https://internal/api/cron/proveedores?etapa=resumen-diario")).toBe(true);
    expect(esLlamadaResumenDiario("https://internal/api/cron/proveedores")).toBe(false);
  });
});
