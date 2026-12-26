import { describe, expect, it, vi } from "vitest";
import { cancelTangolBooking } from "./cancel";
import { createTangolCancelDeps, type CancelBookingRow, type TangolCancelOptions } from "./cancel-deps";
import type { BookingDetailsResult, CancelBookingResult } from "./lib/booking";

const now = new Date("2026-12-12T20:00:00Z");
const request = { id: "req1", tripTitle: "Recoleta a pie", date: "2026-12-20", firstName: "Ana", email: "ana@example.com", language: "es" };
const okCancel: CancelBookingResult = { outcome: "canceled", bookingConfirmation: "OX2528", totalCancelAmount: 0, currency: "USD", modoTest: false, error: null };

function arma(o: { status?: string; hours?: number | null; cancel?: CancelBookingResult | null; details?: BookingDetailsResult; delivery?: string | null; rates?: () => Promise<unknown> } = {}) {
  const fila: CancelBookingRow = { uuid: "tangol:SOL-1", status: o.status ?? "CONFIRMED", supplierReference: "OX2528", delivery: o.delivery === undefined ? JSON.stringify({ modoTest: false }) : o.delivery, productId: "3101", optionId: "A", availabilityId: "2026-12-20" };
  const setStatus = vi.fn(async (_u: string, from: string, to: string) => { if (fila.status !== from) return false; fila.status = to; return true; });
  const api = {
    cancelBooking: vi.fn(async () => { if (o.cancel === null) throw new Error("timeout"); return o.cancel ?? okCancel; }),
    getBookingDetails: vi.fn(async () => o.details ?? ({ status: "unknown" } as BookingDetailsResult)),
    getTourRates: vi.fn(o.rates ?? (async () => ({ options: [{ code: "A", hoursCancelation: o.hours === undefined ? 24 : o.hours }, { code: "B", hoursCancelation: 1 }] }))),
  };
  const sendTeam = vi.fn(async () => undefined);
  const sendCustomer = vi.fn(async () => undefined);
  const opts: TangolCancelOptions = {
    enabled: true, now: () => now, logoUrl: "https://x/logo.png", sendTeam, sendCustomer, api: api as unknown as TangolCancelOptions["api"],
    io: { findRequest: vi.fn(async (ref: string) => (ref === "SOL-1" ? request : null)), findBooking: vi.fn(async () => fila), setStatus },
  };
  return { fila, api, opts, sendTeam, sendCustomer, setStatus, deps: createTangolCancelDeps(opts) };
}

describe("REQ-11343: cancelar una reserva de Tangol desde el sitio", () => {
  it("REQ-11343: dentro del plazo cancela con SOL y OX en real, guarda CANCELLED y avisa al equipo y al cliente", async () => {
    const t = arma();
    expect(await cancelTangolBooking("SOL-1", t.deps)).toEqual({ ok: true, result: "canceled" });
    expect(t.api.cancelBooking).toHaveBeenCalledWith(expect.objectContaining({ bookingReference: "SOL-1", bookingConfirmation: "OX2528", currency: "USD", modoTest: false }));
    expect(t.api.getTourRates).toHaveBeenCalledWith({ tourId: 3101, languageCode: "ESP", currency: "USD" });
    expect(t.fila.status).toBe("CANCELLED");
    expect(t.sendTeam).toHaveBeenCalledTimes(1);
    expect(t.sendCustomer).toHaveBeenCalledWith(expect.objectContaining({ to: "ana@example.com", subject: "Tu reserva SOL-1 quedó cancelada" }));
  });

  it("REQ-11343: un segundo clic no vuelve a llamar a CancelBooking", async () => {
    const t = arma();
    await cancelTangolBooking("SOL-1", t.deps);
    expect(await cancelTangolBooking("SOL-1", t.deps)).toEqual({ ok: false, code: "advisor", reason: "not_confirmed" });
    expect(t.api.cancelBooking).toHaveBeenCalledTimes(1);
  });

  it("REQ-11343: si Tangol rechaza, la reserva vuelve a CONFIRMED y el cliente no recibe correo", async () => {
    const t = arma({ cancel: { outcome: "rejected", bookingConfirmation: null, totalCancelAmount: null, currency: null, modoTest: null, error: { code: "E1", message: "no" } } as CancelBookingResult });
    expect(await cancelTangolBooking("SOL-1", t.deps)).toEqual({ ok: false, code: "rejected" });
    expect(t.fila.status).toBe("CONFIRMED");
    expect(t.sendCustomer).not.toHaveBeenCalled();
  });

  it("REQ-11343: ante error de red consulta con el número OX y, si Tangol la ve cancelada, la da por cancelada", async () => {
    const t = arma({ cancel: null, details: { status: "canceled" } as BookingDetailsResult });
    expect(await cancelTangolBooking("SOL-1", t.deps)).toEqual({ ok: true, result: "canceled" });
    // REQ-11343 → REQ-11453 (INC-036, reincidencia): con el número OX SOLO primero (antes iba junto con el folio).
    expect(t.api.getBookingDetails).toHaveBeenCalledTimes(1);
    expect(t.api.getBookingDetails).toHaveBeenCalledWith({ bookingConfirmation: "OX2528" });
    expect(t.fila.status).toBe("CANCELLED");
  });

  it("REQ-11343: respuesta dudosa sin aclarar deja CANCELLING para revisión y no escribe al cliente", async () => {
    const t = arma({ cancel: null });
    expect(await cancelTangolBooking("SOL-1", t.deps)).toEqual({ ok: false, code: "review" });
    expect(t.fila.status).toBe("CANCELLING");
    expect(t.sendCustomer).not.toHaveBeenCalled();
  });

  it("REQ-11343: fuera del plazo sin cargo o sin plazo no llama a Tangol (asesor)", async () => {
    const tarde = arma({ hours: 200 });
    expect(await cancelTangolBooking("SOL-1", tarde.deps)).toEqual({ ok: false, code: "advisor", reason: "out_of_window" });
    const sinPlazo = arma({ rates: async () => { throw new Error("caída"); } });
    expect(await cancelTangolBooking("SOL-1", sinPlazo.deps)).toEqual({ ok: false, code: "advisor", reason: "no_window" });
    expect(tarde.api.cancelBooking).not.toHaveBeenCalled();
    expect(sinPlazo.api.cancelBooking).not.toHaveBeenCalled();
  });

  it("REQ-11343: sin marca de modo en la fila se cancela como prueba (ModoTest), nunca en real a ciegas", async () => {
    const t = arma({ delivery: null });
    await cancelTangolBooking("SOL-1", t.deps);
    expect(t.api.cancelBooking).toHaveBeenCalledWith(expect.objectContaining({ modoTest: true }));
  });

  it("REQ-11343: solicitud sin reserva de Tangol → not_found", async () => {
    const t = arma();
    expect(await cancelTangolBooking("SOL-X", t.deps)).toEqual({ ok: false, code: "not_found" });
  });

  it("REQ-11835: si la ficha pide 30 días y la opción 24 h, a 8 días del tour no se cancela sola: lo ve una persona", async () => {
    const t = arma();
    const deps = (p: string | null) => createTangolCancelDeps({ ...t.opts, io: { ...t.opts.io, findPolicy: async () => ({ cancellationPolicy: p, availabilityRules: null }) } });
    expect(await cancelTangolBooking("SOL-1", deps("Gratis Hasta 30 Días Antes"))).toMatchObject({ ok: false });
    expect(t.api.cancelBooking).not.toHaveBeenCalled();
    expect(await cancelTangolBooking("SOL-1", deps("Gratis Hasta 48hs Antes"))).toEqual({ ok: true, result: "canceled" });
  });
});
