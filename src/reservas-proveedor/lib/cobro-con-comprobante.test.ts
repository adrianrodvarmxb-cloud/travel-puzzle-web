import { describe, it, expect } from "vitest";
import { ALTA_PROVEEDORES, permite } from "@/proveedores/lib/publicacion";
import { CONFIG_RESERVA_INICIAL } from "./config-inicial";

// Candado: solo se cobra en línea a quien ya tiene cómo mandar confirmación y recordatorios después del cobro.
describe("REQ-11865: no se cobra sin confirmación ni recordatorios", () => {
  it("REQ-11865: «cobrar» solo con solicitud por correo (comprobante y avisos del flujo) o Tangol (voucher propio)", () => {
    const cobran = ALTA_PROVEEDORES.map((a) => a.id).filter((id) => permite(id, "cobrar"));
    const sinSalida = cobran.filter((id) => id !== "tangol" && CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === id)?.canalReserva !== "correo");
    expect(cobran).toContain("fantastica-china");
    expect(sinSalida).toEqual([]);
  });
});
