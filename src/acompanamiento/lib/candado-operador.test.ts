import { describe, it, expect } from "vitest";
import { avisoCanceladaPorOperador, estadoOcto, requiereCandado, reservaCancelada, solicitudVigente } from "./candado-operador";

describe("REQ-11418: candado antes de cada recordatorio (estado en vivo con el operador)", () => {
  it("REQ-11418: Tangol con número OX y Big Bus (OCTO) confirmados piden candado; sin OX o sin reserva, no", () => {
    expect(requiereCandado({ reserva: { provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528" } })).toBe(true);
    expect(requiereCandado({ reserva: { provider: "bigbus-octo", status: "CONFIRMED", supplierReference: null, uuid: "u-1" } })).toBe(true);
    expect(requiereCandado({ reserva: { provider: "tangol", status: "CONFIRMED", supplierReference: null } })).toBe(false);
    expect(requiereCandado({ reserva: { provider: "bigbus-octo", status: "CONFIRMED", supplierReference: null } })).toBe(false);
    expect(requiereCandado({ reserva: null })).toBe(false);
  });
  it("REQ-11418: estado OCTO → CANCELLED/EXPIRED es cancelada; CONFIRMED/REDEEMED confirmada; lo demás no se sabe", () => {
    expect(estadoOcto("CANCELLED")).toBe("canceled");
    expect(estadoOcto("EXPIRED")).toBe("canceled");
    expect(estadoOcto("CONFIRMED")).toBe("confirmed");
    expect(estadoOcto("REDEEMED")).toBe("confirmed");
    expect(estadoOcto("ON_HOLD")).toBe("unknown");
    expect(estadoOcto(undefined)).toBe("unknown");
  });
  it("REQ-11418: el aviso al PO dice folio, operador, confirmación y que no se mandó el recordatorio ni se movió dinero", () => {
    const a = avisoCanceladaPorOperador({ ref: "SOL-20261212-106D", tripTitle: "Recoleta", date: "2026-12-15", reserva: { provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528" } }, "https://tp.test/admin/solicitudes");
    expect(a.subject).toContain("SOL-20261212-106D");
    expect(a.subject).toContain("CANCELADA");
    expect(a.text).toContain("OX2528");
    expect(a.text).toContain("No se mandó el recordatorio");
    expect(a.text).toContain("No se movió dinero");
  });
});

describe("REQ-11419: solicitudes y reservas canceladas fuera de los recordatorios y la reseña", () => {
  it("REQ-11419: TripRequest cancelada, reembolsada o cerrada no es vigente; paid y confirmed sí", () => {
    for (const s of ["paid", "confirmed", undefined]) expect(solicitudVigente(s)).toBe(true);
    for (const s of ["cancelled", "canceled", "cancel_refund_pending", "cancel_requested", "refunded", "reembolsado", "closed", "failed", "expired"]) expect(solicitudVigente(s)).toBe(false);
  });
  it("REQ-11419: OctoBooking CANCELLED o CANCELLING es reserva cancelada", () => {
    expect(reservaCancelada({ status: "CANCELLED" })).toBe(true);
    expect(reservaCancelada({ status: "CANCELLING" })).toBe(true);
    expect(reservaCancelada({ status: "CONFIRMED" })).toBe(false);
    expect(reservaCancelada(null)).toBe(false);
  });
});
