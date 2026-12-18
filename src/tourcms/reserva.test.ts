import { describe, it, expect, vi } from "vitest";
import { reservarExtimeTrasRetencion, type ExtimeReservaDeps } from "./reserva";
import { SHOW_TOUR_107_NEW_BOOKING } from "./lib/fixtures";
import mapa from "./data/extime-tcms.json";
import type { SolicitudExtime } from "./lib/reserva-input";

const sol: SolicitudExtime = {
  ref: "SOL-1", kind: "reserva", tripId: "ext-vam", date: "2027-05-01", time: "08:00", adults: 2, children: 1, infants: 0,
  firstName: "Ana", lastName: "Ruiz", email: "ana@example.com", phone: "+52 55 1234 5678", notes: "",
};
const pases = { proveedor: "TourCMS", servicios: [] } as never;

function deps(over: Partial<ExtimeReservaDeps> = {}, apiOver: Partial<ExtimeReservaDeps["api"]> = {}) {
  const calls: string[] = [];
  const api: ExtimeReservaDeps["api"] = {
    showTour: vi.fn(async () => { calls.push("show"); return { error: "OK", tour: { new_booking: SHOW_TOUR_107_NEW_BOOKING } }; }),
    checkAvailability: vi.fn(async () => { calls.push("avail"); return [{ componentKey: "K1", startDate: "2027-05-01", startTime: "08:00", totalPrice: 50, currency: "EUR", note: "", pickups: [] }]; }),
    startBooking: vi.fn(async () => { calls.push("start"); return { kind: "held" as const, bookingId: "B9", holdSeconds: 900, total: 50, currency: "EUR", commission: 5 }; }),
    commitBooking: vi.fn(async () => { calls.push("commit"); return { kind: "confirmed" as const, bookingId: "B9", voucherUrl: "https://v", pases }; }),
    deleteTemporaryBooking: vi.fn(async () => { calls.push("delete"); return {}; }),
    ...apiOver,
  };
  const d: ExtimeReservaDeps = {
    enabled: true,
    permiteCobrar: () => true,
    load: vi.fn(async () => ({ solicitud: sol, requestId: "req1", paymentId: "pay1" })),
    mapa,
    api,
    claim: vi.fn(async () => true),
    settle: vi.fn(async (i) => (i.action === "capture" ? { ok: true as const, result: "captured" as const, centavos: 100000 } : { ok: true as const, result: "released" as const, centavos: 0 })),
    saveBooking: vi.fn(async () => undefined),
    notifyTeam: vi.fn(async () => undefined),
    notifyCustomer: vi.fn(async () => undefined),
    ...over,
  };
  return { d, calls };
}

describe("reserva de Extime por TourCMS tras la retención", () => {
  it("REQ-11174: confirma en orden (Show Tour → disponibilidad → Start → Commit), cobra y manda el voucher con los pases", async () => {
    const { d, calls } = deps();
    expect(await reservarExtimeTrasRetencion("SOL-1", d)).toEqual({ ok: true, result: "captured", bookingId: "B9" });
    expect(calls).toEqual(["show", "avail", "start", "commit"]);
    expect(d.api.showTour).toHaveBeenCalledWith(174);
    expect(d.api.checkAvailability).toHaveBeenCalledWith({ tourId: 174, date: "2027-05-01", rates: { r1: 2, r2: 1 } });
    expect(d.api.startBooking).toHaveBeenCalledWith(expect.objectContaining({ totalCustomers: 3, agentRef: "SOL-1", components: [{ componentKey: "K1" }] }));
    expect(d.settle).toHaveBeenCalledWith(expect.objectContaining({ action: "capture", silenciarCliente: true, confirmation: { date: "2027-05-01", adults: 2, children: 1, infants: 0, amount: 50, currency: "EUR" } }));
    expect(d.saveBooking).toHaveBeenCalledWith({ ref: "SOL-1", status: "CONFIRMED", bookingId: "B9", pases, voucherUrl: "https://v" });
    expect(d.notifyCustomer).toHaveBeenCalledWith(expect.objectContaining({ bookingId: "B9", voucherUrl: "https://v", centavos: 100000 }));
  });

  it("REQ-11174: apagado, otra agencia o sin permiso de cobrar (candado REQ-11438): no toca TourCMS", async () => {
    expect(await reservarExtimeTrasRetencion("SOL-1", deps({ enabled: false }).d)).toEqual({ ok: false, code: "disabled" });
    expect(await reservarExtimeTrasRetencion("SOL-1", deps({ load: async () => null }).d)).toEqual({ ok: false, code: "not_extime" });
    const sinPermiso = deps({ permiteCobrar: () => false });
    expect(await reservarExtimeTrasRetencion("SOL-1", sinPermiso.d)).toEqual({ ok: false, code: "disabled" });
    expect(sinPermiso.calls).toEqual([]);
  });

  it("REQ-11174: sin tarifa para esa edad → a mano, sin apartar ni cobrar; webhook repetido → nada", async () => {
    const manual = deps({ load: async () => ({ solicitud: { ...sol, infants: 1, adults: 0, children: 0, tripId: "ext-noexiste" }, requestId: "r", paymentId: "p" }) });
    expect(await reservarExtimeTrasRetencion("SOL-1", manual.d)).toEqual({ ok: false, code: "manual" });
    expect(manual.d.notifyTeam).toHaveBeenCalled();
    expect(manual.d.settle).not.toHaveBeenCalled();
    const dup = deps({ claim: async () => false });
    expect(await reservarExtimeTrasRetencion("SOL-1", dup.d)).toEqual({ ok: false, code: "duplicate" });
    expect(dup.calls).toEqual(["show"]);
  });

  it("REQ-11174: sin lugar → libera la retención; error de TourCMS al apartar → revisión sin liberar", async () => {
    const sinLugar = deps({}, { checkAvailability: async () => [] });
    expect(await reservarExtimeTrasRetencion("SOL-1", sinLugar.d)).toEqual({ ok: true, result: "released" });
    expect(sinLugar.d.settle).toHaveBeenCalledWith(expect.objectContaining({ action: "release" }));
    const err = deps({}, { startBooking: async () => ({ kind: "error" as const, error: "INVALID_COMPONENT_KEY" }) });
    expect(await reservarExtimeTrasRetencion("SOL-1", err.d)).toEqual({ ok: false, code: "review" });
    expect(err.d.settle).not.toHaveBeenCalled();
  });

  it("REQ-11174: Commit con error borra el apartado temporal y deja la retención para revisión", async () => {
    const { d, calls } = deps({}, { commitBooking: async () => { calls.push("commit"); return { kind: "error" as const, error: "SUPPLIER_SUBSYSTEM_ERROR" }; } });
    expect(await reservarExtimeTrasRetencion("SOL-1", d)).toEqual({ ok: false, code: "review" });
    expect(calls).toEqual(["show", "avail", "start", "commit", "delete"]);
    expect(d.settle).not.toHaveBeenCalled();
  });

  it("REQ-11174: confirmada pero el precio no cuadra → queda retenida para el OK del PO, sin voucher", async () => {
    const { d } = deps({ settle: async () => ({ ok: false as const, code: "needs_po" as const, reasons: ["price_changed"] as never }) });
    expect(await reservarExtimeTrasRetencion("SOL-1", d)).toMatchObject({ ok: true, result: "needs_po", bookingId: "B9" });
    expect(d.notifyCustomer).not.toHaveBeenCalled();
  });
});
