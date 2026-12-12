import { describe, expect, it } from "vitest";
import { buildHeldPOAviso, limiteRetencion } from "./held-po";

const base = {
  ref: "TP-1234", tripTitle: "China Clásica", tripCode: "FC-01", centavos: 4_550_000, heldAt: new Date("2026-12-11T18:00:00Z"),
  proveedor: { nombre: "Fantástica China", email: "operacion03@fantasticachina.com" }, date: "2027-03-10", time: "",
  optionName: "Hotel 4*", adults: 2, children: 1, infants: 0, childAges: [8], cliente: "Ana López", hotel: "", comments: "Vegetariana",
  adminUrl: "https://travelpuzzle.com.mx/admin/solicitudes",
};

describe("aviso al PO por tarjeta retenida", () => {
  it("REQ-11252: trae los datos para pedirla al proveedor (proveedor, fecha, personas, monto, límite y panel)", () => {
    const { asunto, texto } = buildHeldPOAviso(base);
    expect(asunto).toBe("Tarjeta retenida TP-1234: pídela al proveedor");
    expect(texto).toContain("Viaje: China Clásica (FC-01)");
    expect(texto).toContain("Opción: Hotel 4*");
    expect(texto).toContain("Proveedor: Fantástica China (operacion03@fantasticachina.com)");
    expect(texto).toContain("Fecha: 2027-03-10");
    expect(texto).toContain("Personas: 2 adultos, 1 menor (8 años)");
    expect(texto).toContain("Cliente: Ana López");
    expect(texto).toContain("Comentarios: Vegetariana");
    expect(texto).toContain("Retenido: MXN $45,500");
    expect(texto).toContain("se libera sola el viernes, 18 de diciembre");
    expect(texto).toContain("Panel: https://travelpuzzle.com.mx/admin/solicitudes");
    expect(texto).not.toContain("Hotel: ");
  });

  it("REQ-11252: sin proveedor ligado lo dice, y sin datos opcionales no pinta líneas vacías", () => {
    const { texto } = buildHeldPOAviso({ ref: "TP-1", tripTitle: "Tour", centavos: 100_00, heldAt: base.heldAt, adults: 1, adminUrl: "x" });
    expect(texto).toContain("Proveedor: sin proveedor ligado (revisar en el panel)");
    expect(texto).toContain("Personas: 1 adulto");
    expect(texto).not.toMatch(/Fecha:|Opción:|Cliente:|undefined|null/);
  });

  it("REQ-11252: el límite es el día 7 en hora de CDMX", () => {
    expect(limiteRetencion(new Date("2026-12-12T05:30:00Z"))).toBe("viernes, 18 de diciembre");
  });
});
