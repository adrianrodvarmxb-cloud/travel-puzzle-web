import { describe, it, expect } from "vitest";
import { motivoNoReservar } from "./candado-reserva";
import { leerCanasta } from "./flujo";
import { CANASTA_EJEMPLO } from "./fixtures";

const base = { pagado: true, referencia: "TP-1", bookingId: null, cotizado: { total: 3928, moneda: "EUR" as const }, canasta: leerCanasta(CANASTA_EJEMPLO)! };
const si = () => true;

describe("REQ-12461: primero cobra Travel Puzzle y después se reserva", () => {
  it("REQ-12461: con todo en orden no hay motivo para frenar", () => {
    expect(motivoNoReservar(base, si)).toBeNull();
  });
  it("REQ-12461: sin alta de Eurowelcome en el candado de publicación no se reserva (hoy)", () => {
    expect(motivoNoReservar(base)).toMatch(/candado/);
  });
  it("REQ-12461: sin pago, sin folio, ya reservada o con precio distinto, no se reserva", () => {
    expect(motivoNoReservar({ ...base, pagado: false }, si)).toMatch(/pago/);
    expect(motivoNoReservar({ ...base, referencia: " " }, si)).toMatch(/folio/);
    expect(motivoNoReservar({ ...base, bookingId: 7 }, si)).toMatch(/ya tiene reserva/);
    expect(motivoNoReservar({ ...base, cotizado: { total: 3900, moneda: "EUR" } }, si)).toMatch(/precio/);
    expect(motivoNoReservar({ ...base, cotizado: { total: 3928, moneda: "GBP" } }, si)).toMatch(/precio/);
    expect(motivoNoReservar({ ...base, canasta: { ...base.canasta, total: null } }, si)).toMatch(/precio/);
  });
});
