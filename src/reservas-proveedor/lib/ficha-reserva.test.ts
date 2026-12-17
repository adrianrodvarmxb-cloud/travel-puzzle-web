import { describe, expect, it } from "vitest";
import { ConfigReservaSchema } from "./config";
import { CONFIG_RESERVA_INICIAL } from "./config-inicial";
import { listoParaCobroAuto } from "./ficha-reserva";

const fc = CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === "fantastica-china")!;
const firmada = ConfigReservaSchema.parse({ ...fc, plazoHoras: 48 });

describe("REQ-11303: ficha de reserva por proveedor desde su acuerdo", () => {
  it("REQ-11303: Fantástica China sale de su convenio firmado v6 con tramos evaluables", () => {
    expect(fc.fuente?.tipo).toBe("convenio_firmado");
    expect(fc.fuente?.referencia).toMatch(/v6/);
    expect(fc.terminos?.politica?.tiers.length).toBeGreaterThanOrEqual(5);
    expect(listoParaCobroAuto(firmada).motivos).toEqual([]);
  });

  it("REQ-11303: sin convenio firmado no se cobra solo", () => {
    const r = listoParaCobroAuto(ConfigReservaSchema.parse({ ...firmada, fuente: { ...firmada.fuente!, tipo: "correo_acordado" } }));
    expect(r.ok).toBe(false);
    expect(r.motivos.join()).toMatch(/convenio firmado/);
  });

  it("REQ-11303: el plazo para confirmar no puede pasar la retención de la tarjeta y debe estar decidido", () => {
    expect(listoParaCobroAuto(ConfigReservaSchema.parse({ ...firmada, plazoHoras: 168 }), 120).motivos.join()).toMatch(/retención/);
    expect(listoParaCobroAuto(ConfigReservaSchema.parse({ ...firmada, plazoHoras: null })).motivos.join()).toMatch(/plazo/);
  });

  it("REQ-11303: sin tramos de cancelación ni datos obligatorios no se enciende", () => {
    const sinTramos = ConfigReservaSchema.parse({ ...firmada, terminos: { ...firmada.terminos!, politica: undefined }, datosObligatorios: [] });
    const m = listoParaCobroAuto(sinTramos).motivos.join();
    expect(m).toMatch(/tramos/);
    expect(m).toMatch(/datos obligatorios/);
  });
});
