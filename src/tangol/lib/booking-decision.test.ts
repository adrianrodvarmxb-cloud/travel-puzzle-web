import { describe, it, expect } from "vitest";
import { decideAfterMake, decideAfterDetails, type SentBooking } from "./booking-decision";
import type { MakeBookingResult, BookingDetailsResult } from "./booking";

const sent: SentBooking = { date: "2027-01-15", adults: 2, children: 1, infants: 0 };
const make = (o: Partial<MakeBookingResult>): MakeBookingResult => ({
  outcome: "doubtful", bookingReference: "TP-1001", bookingConfirmation: null, currency: "USD", totalRackAmount: 150, modoTest: true, tours: [], error: null, ...o,
});
const details = (o: Partial<BookingDetailsResult>): BookingDetailsResult => ({
  status: "unknown", bookingReference: "TP-1001", bookingConfirmation: null, travelDate: null, total: null, currency: null, adu: null, child: null, inf: null, tours: [], ...o,
});

describe("REQ-10565: decisión tras MakeBooking (G3 = A)", () => {
  it("REQ-10565: confirmada → capturar con la confirmación de Tangol (fecha del tour, personas enviadas, monto y moneda de Tangol)", () => {
    const d = decideAfterMake(make({ outcome: "confirmed", bookingConfirmation: "TG-77", tours: [{ tourId: 1, optionCode: "68", tourName: null, optionName: null, rackRate: 50, rackAmount: 150, pickUpLocation: null, pickUpTime: null, tourDate: "2027-01-15" }] }), sent);
    expect(d).toEqual({ action: "capture", bookingConfirmation: "TG-77", confirmation: { date: "2027-01-15", adults: 2, children: 1, infants: 0, amount: 150, currency: "USD" } });
  });

  it("REQ-10565: confirmada sin monto o sin moneda → capturar pero marcada ambigua (el cobro lo decide el PO)", () => {
    const d = decideAfterMake(make({ outcome: "confirmed", bookingConfirmation: "TG-77", totalRackAmount: null }), sent);
    expect(d.action).toBe("capture");
    if (d.action === "capture") expect(d.confirmation.ambiguous).toBe(true);
  });

  it("REQ-10565: rechazada → liberar con el error de Tangol como motivo", () => {
    expect(decideAfterMake(make({ outcome: "rejected", error: { code: "E12", message: "Sin cupo" } }), sent)).toEqual({ action: "release", reason: "Tangol rechazó la reserva: E12 Sin cupo" });
  });

  it("REQ-10565: dudosa (o sin respuesta) → consultar GetBookingDetails, nunca un segundo MakeBooking", () => {
    expect(decideAfterMake(make({ outcome: "doubtful" }), sent)).toEqual({ action: "lookup" });
    expect(decideAfterMake(null, sent)).toEqual({ action: "lookup" });
  });

  it("REQ-10565: la consulta dice CONFIRMED con número → capturar con fecha, personas y total de la consulta", () => {
    const d = decideAfterDetails(details({ status: "confirmed", bookingConfirmation: "TG-88", travelDate: "2027-01-15", total: 150, currency: "USD", adu: 2, child: 1, inf: 0 }), sent);
    expect(d).toEqual({ action: "capture", bookingConfirmation: "TG-88", confirmation: { date: "2027-01-15", adults: 2, children: 1, infants: 0, amount: 150, currency: "USD" } });
  });

  it("REQ-10565: la consulta dice CANCELED → liberar", () => {
    expect(decideAfterDetails(details({ status: "canceled" }), sent)).toEqual({ action: "release", reason: "Tangol no tiene la reserva confirmada (cancelada)" });
  });

  it("REQ-10565: la consulta no aclara (o falla) → ni cobrar ni liberar: revisión del equipo", () => {
    expect(decideAfterDetails(details({ status: "unknown" }), sent)).toEqual({ action: "review", reason: "Respuesta dudosa de Tangol y la consulta no aclaró el estado" });
    expect(decideAfterDetails(null, sent)).toEqual({ action: "review", reason: "Respuesta dudosa de Tangol y la consulta no aclaró el estado" });
    expect(decideAfterDetails(details({ status: "confirmed", bookingConfirmation: null }), sent).action).toBe("review");
  });
});
