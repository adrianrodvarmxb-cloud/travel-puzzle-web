import { describe, expect, it } from "vitest";
import type { CambioPrecio } from "./cambios-lista";
import { correoAplicacion } from "./cambios-correo";
import { COPIAS, FIRMA_EN } from "./correo";

const c: CambioPrecio = {
  id: "c1", proveedor: "exotic-escapes", producto: "Golden Triangle", tipo: "precio", desde: "2027-04-01",
  neto: { monto: 1080, moneda: "USD", montoVerificado: 1080 }, fuente: { mensajeId: "<m>", fecha: "2026-12-30" },
};

describe("REQ-10680: correo de aplicación al proveedor", () => {
  it("REQ-10680: lleva el detalle de cada cambio como quedó leído, con copia al PO y a Claudia", () => {
    const m = correoAplicacion({ para: ["ops@proveedor.example"], idioma: "en", cambios: [c, { ...c, id: "c2", producto: "Kerala" }] })!;
    expect(m.cc).toEqual(COPIAS);
    expect(m.text).toContain("Golden Triangle: USD 1080, from 2027-04-01");
    expect(m.text).toContain("Kerala");
    expect(m.text).toContain(FIRMA_EN);
    expect(m.text).not.toMatch(/margin|markup|selling price|MXN/i);
  });
  it("REQ-10680: en español; sin cambios no hay correo", () => {
    expect(correoAplicacion({ para: ["a@b.example"], idioma: "es", cambios: [c] })!.text).toContain("desde 2027-04-01");
    expect(correoAplicacion({ para: ["a@b.example"], idioma: "es", cambios: [] })).toBeNull();
  });
});
