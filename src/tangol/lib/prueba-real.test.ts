import { describe, it, expect } from "vitest";
import { entradaPruebaReal, reservaDesdeConsulta, veredictoPruebaReal, sqlMarcarCanceladaPruebaReal, debeMarcarCancelada } from "./prueba-real";
import type { MakeBookingResult, CancelBookingResult } from "./booking";

const make = (o: Partial<MakeBookingResult>): MakeBookingResult => ({ outcome: "confirmed", bookingReference: "TP-PR-1", bookingConfirmation: "OX1", currency: "USD", totalRackAmount: 15, modoTest: false, tours: [], error: null, ...o });
const cancel = (o: Partial<CancelBookingResult>): CancelBookingResult => ({ outcome: "canceled", bookingConfirmation: "OX1", totalCancelAmount: 0, currency: "USD", modoTest: false, error: null, ...o });

describe("REQ-11316: prueba real única de reserva en Tangol", () => {
  it("REQ-11316: la entrada es de un adulto del equipo, en USD, y pide reserva REAL (modoTest:false)", () => {
    const e = entradaPruebaReal({ tourId: 48042, optionCode: "82", date: "2027-01-20", ref: "TP-PR-1", now: new Date("2026-12-12T04:00:00Z") });
    expect(e.modoTest).toBe(false);
    expect(e.travellers).toHaveLength(1);
    expect(e.travellers[0]).toMatchObject({ ageBand: "ADU", hotel: "TravelerHotel" });
    expect(e.tour).toMatchObject({ tourId: 48042, optionCode: "82", date: "2027-01-20", currency: 1 });
    expect(e.contactEmail).toMatch(/@travelpuzzle\.com\.mx$/);
  });
  it("REQ-11316: 0 = reservó en real y canceló", () => {
    expect(veredictoPruebaReal(make({}), cancel({})).codigo).toBe(0);
  });
  it("REQ-11316: 1 = no reservó, o Tangol respondió en ModoTest (pasarela sin TANGOL_BOOKING_LIVE)", () => {
    expect(veredictoPruebaReal(make({ outcome: "rejected", error: { code: "07", message: "x" } }), null).codigo).toBe(1);
    const v = veredictoPruebaReal(make({ modoTest: true }), null);
    expect(v.codigo).toBe(1);
    expect(v.texto).toContain("ModoTest");
  });
  it("REQ-11316: 2 = reservó en real y NO canceló: avisar para cancelar a mano", () => {
    expect(veredictoPruebaReal(make({}), cancel({ outcome: "rejected", error: { code: "08", message: "Error when canceling booking." } })).codigo).toBe(2);
    expect(veredictoPruebaReal(make({}), null).codigo).toBe(2);
  });
  it("REQ-11316: viajero «tangol» lleva nacimiento, documento, correo y teléfono como el ejemplo de Hernán; idioma ENG", () => {
    const e = entradaPruebaReal({ tourId: 48042, optionCode: "82", date: "2027-01-20", ref: "TP-PR-1", now: new Date(), viajero: "tangol", idioma: "ENG" });
    expect(e.languageCode).toBe("ENG");
    expect(e.travellers[0]).toMatchObject({ birthDate: "1990-01-01T00:00:00", docIssuedDate: "2020-01-01T00:00:00", docExpirationDate: "2030-01-01T00:00:00", hotel: "TravelerHotel" });
    expect(e.travellers[0]).not.toHaveProperty("docType");
    expect(e.travellers[0]).not.toHaveProperty("nationality");
    expect(e.travellers[0]).not.toHaveProperty("gender");
  });
});

describe("REQ-11337: cancelar por número de confirmación de Tangol", () => {
  const unknown = { status: "unknown" as const, bookingReference: "SOL-1", bookingConfirmation: null, travelDate: null, total: null, currency: null, adu: null, child: null, inf: null, tours: [] };
  it("REQ-11337: con OX… dado a mano, la reserva se toma por confirmada aunque Tangol responda «unknown» a nuestra referencia (reserva real OX2528)", () => {
    const r = reservaDesdeConsulta("SOL-1", unknown, "OX2528");
    expect(r).toMatchObject({ outcome: "confirmed", bookingConfirmation: "OX2528", modoTest: false, error: null });
    expect(reservaDesdeConsulta("SOL-1", null, "OX2528").outcome).toBe("confirmed");
  });
  it("REQ-11337: sin confirmación a mano, «unknown» sigue siendo dudosa (nada que cancelar); «canceled» no se vuelve a cancelar aunque venga el OX", () => {
    expect(reservaDesdeConsulta("SOL-1", unknown, null)).toMatchObject({ outcome: "doubtful", bookingConfirmation: null });
    expect(reservaDesdeConsulta("SOL-1", { ...unknown, status: "canceled", bookingConfirmation: "OX2528" }, "OX2528").outcome).toBe("rejected");
    expect(reservaDesdeConsulta("SOL-1", { ...unknown, status: "confirmed", bookingConfirmation: "OX9" }, null)).toMatchObject({ outcome: "confirmed", bookingConfirmation: "OX9" });
  });
});

describe("REQ-11417: cancelar por la prueba real deja la reserva del sitio CANCELLED en la base (como REQ-11343)", () => {
  it("REQ-11417: con folio y OX arma un UPDATE de OctoBooking (Tangol, CONFIRMED o CANCELLING → CANCELLED) y su verificación", () => {
    const s = sqlMarcarCanceladaPruebaReal({ referencia: "SOL-20261212-106D", confirmacion: "OX2528" })!;
    expect(s.update).toMatch(/^UPDATE "OctoBooking" SET "status" = 'CANCELLED'/);
    expect(s.update).toContain(`"provider" = 'tangol'`);
    expect(s.update).toContain(`"status" IN ('CONFIRMED', 'CANCELLING')`);
    expect(s.update).toContain(`"ref" = 'SOL-20261212-106D'`);
    expect(s.update).toContain(`"supplierReference" = 'OX2528'`);
    expect(s.update).not.toMatch(/TripRequest" SET|Payment|DELETE/); // no toca la solicitud ni el dinero
    expect(s.verificar).toMatch(/^SELECT .*"OctoBooking"/);
  });
  it("REQ-11417: sin OX solo por folio; con valores fuera de formato no arma nada (nunca SQL con comillas del input)", () => {
    expect(sqlMarcarCanceladaPruebaReal({ referencia: "SOL-1", confirmacion: null })!.update).not.toContain("supplierReference");
    expect(sqlMarcarCanceladaPruebaReal({ referencia: "SOL-1'; DROP TABLE x;--", confirmacion: null })).toBeNull();
    expect(sqlMarcarCanceladaPruebaReal({ referencia: "SOL-1", confirmacion: "OX'1" })).toBeNull();
    expect(sqlMarcarCanceladaPruebaReal({ referencia: "", confirmacion: null })).toBeNull();
  });
  it("REQ-11417: se marca si Tangol confirmó la cancelación o ya la tenía cancelada; si no, no", () => {
    expect(debeMarcarCancelada({ outcome: "canceled" } as never, null)).toBe(true);
    expect(debeMarcarCancelada(null, "canceled")).toBe(true);
    expect(debeMarcarCancelada({ outcome: "rejected" } as never, "confirmed")).toBe(false);
    expect(debeMarcarCancelada(null, "unknown")).toBe(false);
  });
});
