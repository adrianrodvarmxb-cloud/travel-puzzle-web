import { describe, it, expect } from "vitest";
import { avisoCambioPO, cambioDeReserva, claveCambio, correoCambioCliente, enVentanaDeVigilancia, esHoraDeVigilancia } from "./vigilancia";

const r = { ref: "SOL-1", fecha: "2026-12-20", confirmacion: "OX2528" };
describe("REQ-11362: vigilancia diaria de reservas de Tangol", () => {
  it("REQ-11362: detecta cancelación y cambio de fecha; lo dudoso o igual no es cambio", () => {
    expect(cambioDeReserva(r, { status: "canceled", travelDate: null })).toEqual({ tipo: "cancelada" });
    expect(cambioDeReserva(r, { status: "confirmed", travelDate: "2026-12-21T00:00:00" })).toEqual({ tipo: "fecha", nueva: "2026-12-21" });
    expect(cambioDeReserva(r, { status: "confirmed", travelDate: "2026-12-20T00:00:00" })).toBeNull();
    expect(cambioDeReserva(r, { status: "confirmed", travelDate: null })).toBeNull();
    expect(cambioDeReserva(r, { status: "unknown", travelDate: "2027-01-01" })).toBeNull();
  });
  it("REQ-11362: solo una vez al día (14:00 UTC) y solo los próximos 14 días", () => {
    expect(esHoraDeVigilancia(new Date("2026-12-12T14:00:00Z"))).toBe(true);
    expect(esHoraDeVigilancia(new Date("2026-12-12T14:05:00Z"))).toBe(false);
    const now = new Date("2026-12-12T14:00:00Z");
    expect(enVentanaDeVigilancia("2026-12-12", now)).toBe(true);
    expect(enVentanaDeVigilancia("2026-12-26", now)).toBe(true);
    expect(enVentanaDeVigilancia("2026-12-27", now)).toBe(false);
    expect(enVentanaDeVigilancia("2026-12-11", now)).toBe(false);
  });
  it("REQ-11362: aviso al PO y correo al cliente con el cambio; claves distintas por cambio", () => {
    const po = avisoCambioPO({ ...r, tourTitle: "City tour" }, { tipo: "cancelada" }, "https://tp.test/admin/solicitudes");
    expect(po.subject).toContain("CANCELADA");
    expect(po.text).toContain("nada se reembolsa solo");
    const m = correoCambioCliente({ ...r, tourTitle: "City tour", firstName: "Ana", lang: "es", logoUrl: "https://tp.test/l.png" }, { tipo: "fecha", nueva: "2026-12-21" });
    expect(m.text).toContain("pasó del domingo 20 de diciembre de 2026 al lunes 21 de diciembre de 2026");
    expect(claveCambio({ tipo: "cancelada" })).not.toBe(claveCambio({ tipo: "fecha", nueva: "2026-12-21" }));
  });
});
