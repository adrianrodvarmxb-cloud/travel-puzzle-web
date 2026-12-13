import { describe, it, expect } from "vitest";
import { entradaPruebaReal, reservaDesdeConsulta, veredictoPruebaReal } from "./prueba-real";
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
