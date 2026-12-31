import { describe, expect, it } from "vitest";
import type { CambioPrecio } from "./cambios-lista";
import { decidirCambio, textoAvisoCambio } from "./cambios-regla";

const cambio = (monto: number, extra: Partial<CambioPrecio["neto"]> = {}): CambioPrecio => ({
  id: "c1", proveedor: "exotic-escapes", producto: "Triángulo de Oro", tipo: "precio", desde: "2027-04-01",
  neto: { monto, moneda: "USD", montoVerificado: monto, ...extra }, fuente: { mensajeId: "<m>", fecha: "2026-12-30" },
});
const vigente = { monto: 1000, moneda: "USD" as const };
const decide = (monto: number) => decidirCambio(cambio(monto), vigente).decision;

describe("REQ-10684: tope del 20 % para aplicar un cambio de tarifa", () => {
  it("REQ-10684: hasta 20 % (subida o bajada) se aplica; más de 20 % pide autorización", () => {
    expect([1199, 1200, 800].map(decide)).toEqual(["aplicar", "aplicar", "aplicar"]);
    expect([1200.01, 1201, 799].map(decide)).toEqual(["autorizacion", "autorizacion", "autorizacion"]);
    expect(decidirCambio(cambio(1100), vigente).pct).toBe(10);
  });
  it("REQ-10678: sin doble lectura, sin neto vigente o en otra moneda no se aplica sola", () => {
    expect(decidirCambio(cambio(1100, { montoVerificado: 1110 }), vigente).decision).toBe("propuesta");
    expect(decidirCambio(cambio(1100), undefined).decision).toBe("propuesta");
    expect(decidirCambio(cambio(1100, { moneda: "EUR" }), vigente).decision).toBe("propuesta");
  });
  it("REQ-10684: el aviso dice qué hacer y no lleva el neto", () => {
    const d = decidirCambio(cambio(1500), vigente);
    const t = textoAvisoCambio(7, cambio(1500), d);
    expect(t).toContain("autorizo C-7");
    expect(t).toContain("+50 %");
    expect(t).not.toMatch(/1500|1000|USD/);
    expect(textoAvisoCambio(8, cambio(900), decidirCambio(cambio(900), vigente))).toContain("-10 %");
  });
});
