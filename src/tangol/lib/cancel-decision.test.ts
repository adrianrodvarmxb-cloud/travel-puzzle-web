import { describe, expect, it } from "vitest";
import { decideAfterCancel, decideAfterCancelDetails, tangolCancelWindow } from "./cancel-decision";
import type { BookingDetailsResult, CancelBookingResult } from "./booking";

const base = { status: "CONFIRMED", bookingConfirmation: "TG-1", tourDate: "2026-12-20", hoursCancelation: 48 };
const at = (iso: string) => new Date(iso);

describe("tangolCancelWindow", () => {
  it("REQ-10562: dentro del plazo se puede cancelar; el plazo se cuenta desde las 00:00 UTC del día del tour (conservador)", () => {
    const w = tangolCancelWindow(base, at("2026-12-17T23:59:00Z"));
    expect(w).toEqual({ action: "cancel", deadline: "2026-12-18T00:00:00.000Z" });
  });

  it("REQ-10562: en el plazo o después ya no se cancela en automático: pasa con asesor", () => {
    expect(tangolCancelWindow(base, at("2026-12-18T00:00:00Z"))).toEqual({ action: "advisor", reason: "out_of_window" });
    expect(tangolCancelWindow(base, at("2026-12-19T10:00:00Z")).action).toBe("advisor");
  });

  it("REQ-10562: sin dato de plazo (null, negativo o no numérico) → solo con asesor", () => {
    for (const h of [null, -1, Number.NaN]) {
      expect(tangolCancelWindow({ ...base, hoursCancelation: h }, at("2026-12-01T00:00:00Z"))).toEqual({ action: "advisor", reason: "no_window" });
    }
  });

  it("REQ-10562: plazo 0 h permite cancelar hasta las 00:00 UTC del día del tour", () => {
    expect(tangolCancelWindow({ ...base, hoursCancelation: 0 }, at("2026-12-19T23:00:00Z")).action).toBe("cancel");
    expect(tangolCancelWindow({ ...base, hoursCancelation: 0 }, at("2026-12-20T00:00:00Z")).action).toBe("advisor");
  });

  it("REQ-10562: solo una reserva CONFIRMED con BookingConfirmation se cancela; fecha inválida → asesor", () => {
    expect(tangolCancelWindow({ ...base, status: "PENDING_REVIEW" }, at("2026-12-01T00:00:00Z"))).toEqual({ action: "advisor", reason: "not_confirmed" });
    expect(tangolCancelWindow({ ...base, bookingConfirmation: null }, at("2026-12-01T00:00:00Z"))).toEqual({ action: "advisor", reason: "not_confirmed" });
    expect(tangolCancelWindow({ ...base, tourDate: "20-12-2026" }, at("2026-12-01T00:00:00Z"))).toEqual({ action: "advisor", reason: "no_date" });
    expect(tangolCancelWindow({ ...base, tourDate: "2026-02-31" }, at("2026-01-01T00:00:00Z"))).toEqual({ action: "advisor", reason: "no_date" });
  });
});

const cancelRes = (o: Partial<CancelBookingResult>): CancelBookingResult => ({ outcome: "canceled", bookingConfirmation: "TG-1", totalCancelAmount: 10, currency: "USD", modoTest: true, error: null, ...o });
const details = (status: BookingDetailsResult["status"]): BookingDetailsResult => ({ status, bookingReference: "R1", bookingConfirmation: "TG-1", travelDate: null, total: null, currency: null, adu: null, child: null, inf: null, tours: [] });

describe("decideAfterCancel", () => {
  it("REQ-10562: cancelada → se marca y el equipo reembolsa en un clic con el monto de cancelación de Tangol (G5 = B)", () => {
    expect(decideAfterCancel(cancelRes({}))).toEqual({ action: "canceled", totalCancelAmount: 10, currency: "USD" });
  });
  it("REQ-10562: rechazada → no se marca y lleva el motivo de Tangol", () => {
    expect(decideAfterCancel(cancelRes({ outcome: "rejected", error: { code: "E9", message: "Fuera de plazo" } }))).toEqual({ action: "rejected", reason: "Tangol rechazó la cancelación: E9 Fuera de plazo" });
  });
  it("REQ-10562: dudosa o sin respuesta → consultar GetBookingDetails antes de decidir", () => {
    expect(decideAfterCancel(null)).toEqual({ action: "lookup" });
    expect(decideAfterCancel(cancelRes({ outcome: "doubtful" }))).toEqual({ action: "lookup" });
  });
  it("REQ-10562: tras la consulta: CANCELED → cancelada sin monto; CONFIRMED → rechazada; desconocida → revisión", () => {
    expect(decideAfterCancelDetails(details("canceled"))).toEqual({ action: "canceled", totalCancelAmount: null, currency: null });
    expect(decideAfterCancelDetails(details("confirmed")).action).toBe("rejected");
    expect(decideAfterCancelDetails(details("unknown")).action).toBe("review");
    expect(decideAfterCancelDetails(null).action).toBe("review");
  });
});
