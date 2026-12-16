import { describe, expect, it, vi } from "vitest";
import { cancelTangolBooking, type CancelDeps, type TangolBookingToCancel } from "./cancel";
import type { BookingDetailsResult, CancelBookingResult } from "./lib/booking";

const booking: TangolBookingToCancel = {
  bookingReference: "TP-ABC", bookingConfirmation: "TG-1", currency: "USD", tourDate: "2026-12-20",
  hoursCancelation: 48, status: "CONFIRMED", modoTest: true,
};
const ok: CancelBookingResult = { outcome: "canceled", bookingConfirmation: "TG-1", totalCancelAmount: 12.5, currency: "USD", modoTest: true, error: null };
const now = new Date("2026-12-10T12:00:00Z");

function deps(o: Partial<CancelDeps> = {}): CancelDeps {
  return {
    enabled: true,
    now: () => now,
    loadBooking: vi.fn(async () => booking),
    claimCancel: vi.fn(async () => true),
    cancelBooking: vi.fn(async () => ok),
    getBookingDetails: vi.fn(async () => ({ status: "unknown" }) as BookingDetailsResult),
    markCanceled: vi.fn(async () => undefined),
    notifyTeam: vi.fn(async () => undefined),
    ...o,
  };
}

describe("cancelTangolBooking", () => {
  it("REQ-10562: con la bandera apagada no lee ni llama a Tangol", async () => {
    const d = deps({ enabled: false });
    expect(await cancelTangolBooking("TP-ABC", d)).toEqual({ ok: false, code: "disabled" });
    expect(d.loadBooking).not.toHaveBeenCalled();
    expect(d.cancelBooking).not.toHaveBeenCalled();
  });

  it("REQ-10562: dentro del plazo llama CancelBooking una vez, marca cancelada y avisa al equipo para el reembolso en un clic", async () => {
    const d = deps();
    expect(await cancelTangolBooking("TP-ABC", d)).toEqual({ ok: true, result: "canceled" });
    expect(d.cancelBooking).toHaveBeenCalledWith({ bookingReference: "TP-ABC", bookingConfirmation: "TG-1", currency: "USD", modoTest: true });
    expect(d.markCanceled).toHaveBeenCalledWith({ ref: "TP-ABC", totalCancelAmount: 12.5, currency: "USD" });
    const msg = vi.mocked(d.notifyTeam).mock.calls[0][0];
    expect(msg.subject).toContain("TP-ABC");
    expect(msg.text).toContain("reembolso");
    expect(msg.text).toContain("12.5 USD");
  });

  it("REQ-10562: una reserva hecha fuera de ModoTest se cancela fuera de ModoTest; cualquier otro valor va en ModoTest", async () => {
    const live = deps({ loadBooking: vi.fn(async () => ({ ...booking, modoTest: false })) });
    await cancelTangolBooking("TP-ABC", live);
    expect(vi.mocked(live.cancelBooking).mock.calls[0][0].modoTest).toBe(false);
    const unknown = deps({ loadBooking: vi.fn(async () => ({ ...booking, modoTest: null })) });
    await cancelTangolBooking("TP-ABC", unknown);
    expect(vi.mocked(unknown.cancelBooking).mock.calls[0][0].modoTest).toBe(true);
  });

  it("REQ-10562: fuera de plazo o sin plazo no llama a Tangol: pasa con asesor", async () => {
    const late = deps({ now: () => new Date("2026-12-19T00:00:00Z") });
    expect(await cancelTangolBooking("TP-ABC", late)).toEqual({ ok: false, code: "advisor", reason: "out_of_window" });
    expect(late.claimCancel).not.toHaveBeenCalled();
    expect(late.cancelBooking).not.toHaveBeenCalled();
    const none = deps({ loadBooking: vi.fn(async () => ({ ...booking, hoursCancelation: null })) });
    expect(await cancelTangolBooking("TP-ABC", none)).toEqual({ ok: false, code: "advisor", reason: "no_window" });
  });

  it("REQ-10562: reserva que no es de Tangol → not_found; segunda petición → duplicate sin otro CancelBooking", async () => {
    expect(await cancelTangolBooking("X", deps({ loadBooking: vi.fn(async () => null) }))).toEqual({ ok: false, code: "not_found" });
    const dup = deps({ claimCancel: vi.fn(async () => false) });
    expect(await cancelTangolBooking("TP-ABC", dup)).toEqual({ ok: false, code: "duplicate" });
    expect(dup.cancelBooking).not.toHaveBeenCalled();
  });

  it("REQ-10562: rechazada por Tangol → no se marca, avisa al equipo con el motivo", async () => {
    const d = deps({ cancelBooking: vi.fn(async () => ({ ...ok, outcome: "rejected" as const, error: { code: "E9", message: "No" } })) });
    expect(await cancelTangolBooking("TP-ABC", d)).toEqual({ ok: false, code: "rejected" });
    expect(d.markCanceled).not.toHaveBeenCalled();
    expect(vi.mocked(d.notifyTeam).mock.calls[0][0].text).toContain("E9");
  });

  it("REQ-10562: dudosa → GetBookingDetails; si dice CANCELED se marca; si no aclara → revisión sin marcar", async () => {
    const throws = vi.fn(async () => { throw new Error("timeout"); });
    const cleared = deps({ cancelBooking: throws, getBookingDetails: vi.fn(async () => ({ status: "canceled" }) as BookingDetailsResult) });
    expect(await cancelTangolBooking("TP-ABC", cleared)).toEqual({ ok: true, result: "canceled" });
    // REQ-11343 → REQ-11453 (INC-036, reincidencia): con el número de Tangol SOLO primero (antes iba junto con el folio).
    expect(cleared.getBookingDetails).toHaveBeenCalledTimes(1);
    expect(cleared.getBookingDetails).toHaveBeenNthCalledWith(1, { bookingConfirmation: "TG-1" });
    expect(cleared.markCanceled).toHaveBeenCalledWith({ ref: "TP-ABC", totalCancelAmount: null, currency: null });
    const unclear = deps({ cancelBooking: throws });
    expect(await cancelTangolBooking("TP-ABC", unclear)).toEqual({ ok: false, code: "review" });
    expect(unclear.markCanceled).not.toHaveBeenCalled();
    expect(unclear.notifyTeam).toHaveBeenCalled();
    // REQ-11453: sin estado claro reintenta con ambos y luego con el folio.
    expect(vi.mocked(unclear.getBookingDetails).mock.calls.map((c) => c[0])).toEqual([{ bookingConfirmation: "TG-1" }, { bookingReference: "TP-ABC", bookingConfirmation: "TG-1" }, { bookingReference: "TP-ABC" }]);
  });

  it("REQ-10562: si falla guardar o avisar, el resultado de Tangol se respeta", async () => {
    const d = deps({ markCanceled: vi.fn(async () => { throw new Error("db"); }), notifyTeam: vi.fn(async () => { throw new Error("mail"); }) });
    expect(await cancelTangolBooking("TP-ABC", d)).toEqual({ ok: true, result: "canceled" });
  });
});
