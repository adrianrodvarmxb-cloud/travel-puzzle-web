import { describe, expect, it } from "vitest";
import { APROBACIONES_PREVIAS, decidirSalida, estadoInicial } from "./aprobacion";

describe("aprobación del PO para las primeras solicitudes (REQ-11259)", () => {
  it("REQ-11259: apagado o sin config → no se solicita", () => {
    expect(decidirSalida(null)).toBe("no_solicitar");
    expect(decidirSalida({ reservaModo: "apagado", aprobadasPrevias: 10 })).toBe("no_solicitar");
    expect(estadoInicial("no_solicitar")).toBeNull();
  });

  it("REQ-11259: en 'aprobacion', las 3 primeras piden «sí» del PO; de la 4.ª en adelante salen solas", () => {
    expect(APROBACIONES_PREVIAS).toBe(3);
    for (const n of [0, 1, 2]) expect(decidirSalida({ reservaModo: "aprobacion", aprobadasPrevias: n })).toBe("pedir_si_po");
    for (const n of [3, 4, 50]) expect(decidirSalida({ reservaModo: "aprobacion", aprobadasPrevias: n })).toBe("directo");
    expect(estadoInicial("pedir_si_po")).toBe("pendiente_aprobacion");
    expect(estadoInicial("directo")).toBe("enviada");
  });

  it("REQ-11259: en 'directo' sale sola", () => {
    expect(decidirSalida({ reservaModo: "directo", aprobadasPrevias: 0 })).toBe("directo");
  });
});
