import { describe, it, expect, vi } from "vitest";
import { createExtimeReserveDeps, extimeHeldHookFromEnv, type ExtimeReserveIo } from "./reserva-deps";
import { reservarExtimeTrasRetencion } from "./reserva";
import { SHOW_TOUR_107_NEW_BOOKING } from "./lib/fixtures";
import { normalizarEntrega } from "@/booking/lib/pases";
import mapa from "./data/extime-tcms.json";

const req = {
  id: "req_1", ref: "SOL-1", kind: "reserva", tripId: "ext-vam", tripTitle: "Versalles esencial", date: "2027-05-01", time: "08:00",
  adults: 2, children: 0, infants: 0, firstName: "Ana", lastName: "Ruiz", email: "ana@example.com", phone: "+52 55 1", notes: "", language: "es",
};
const pases = normalizarEntrega("TourCMS", [{ servicio: "Versalles", referenciaProveedor: null, simbologia: "QR_CODE", codigos: [{ valor: "QR1", etiqueta: null, asiento: null }], enlaces: [] }]);

function make(over: Partial<ExtimeReserveIo> = {}) {
  const rows = new Map<string, Record<string, unknown>>();
  const io: ExtimeReserveIo = {
    findRequest: vi.fn(async (ref) => (ref === req.ref ? req : null)),
    findHeldPaymentId: vi.fn(async () => "pay_1"),
    insertClaim: vi.fn(async (row) => { if (rows.has(row.uuid)) return false; rows.set(row.uuid, { ...row }); return true; }),
    updateBooking: vi.fn(async (uuid, data) => { rows.set(uuid, { ...rows.get(uuid), ...data }); }),
    ...over,
  };
  const api = {
    showTour: vi.fn(async () => ({ error: "OK", tour: { new_booking: SHOW_TOUR_107_NEW_BOOKING } })),
    checkAvailability: vi.fn(async () => [{ componentKey: "K", startDate: "2027-05-01", startTime: "08:00", totalPrice: 36, currency: "EUR", note: "", pickups: [] }]),
    startBooking: vi.fn(async () => ({ kind: "held" as const, bookingId: "B1", holdSeconds: 900, total: 36, currency: "EUR", commission: null })),
    commitBooking: vi.fn(async () => ({ kind: "confirmed" as const, bookingId: "B1", voucherUrl: "https://v/1", pases })),
    deleteTemporaryBooking: vi.fn(async () => ({})),
  };
  const sendCustomer = vi.fn(async () => undefined);
  const deps = createExtimeReserveDeps({
    enabled: true, permiteCobrar: () => true, mapa, io, api,
    settle: vi.fn(async () => ({ ok: true as const, result: "captured" as const, centavos: 80000 })),
    sendTeam: vi.fn(async () => undefined), sendCustomer, voucher: { logoUrl: "https://x/logo.png" },
  });
  return { deps, io, rows, api, sendCustomer };
}

describe("dependencias de la reserva de Extime por TourCMS", () => {
  it("REQ-11174: aparta una sola vez en OctoBooking (provider extime-tourcms), guarda el número y los pases y manda el voucher", async () => {
    const m = make();
    expect(await reservarExtimeTrasRetencion("SOL-1", m.deps)).toEqual({ ok: true, result: "captured", bookingId: "B1" });
    expect(m.io.insertClaim).toHaveBeenCalledWith(expect.objectContaining({ uuid: "extime-tourcms:SOL-1", provider: "extime-tourcms", requestId: "req_1", paymentId: "pay_1", productId: "174", availabilityId: "2027-05-01", status: "RESERVING" }));
    expect(m.rows.get("extime-tourcms:SOL-1")).toMatchObject({ status: "CONFIRMED", supplierReference: "B1" });
    expect(JSON.parse(String(m.rows.get("extime-tourcms:SOL-1")!.delivery)).voucherUrl).toBe("https://v/1");
    expect(m.sendCustomer).toHaveBeenCalledWith(expect.objectContaining({ to: "ana@example.com", subject: "Travel Puzzle / Tu reserva confirmada · SOL-1" }));
    // webhook repetido: no se reserva de nuevo
    expect(await reservarExtimeTrasRetencion("SOL-1", m.deps)).toEqual({ ok: false, code: "duplicate" });
    expect(m.api.startBooking).toHaveBeenCalledTimes(1);
  });

  it("REQ-11174: no es de Extime o no hay pago retenido → no la toca", async () => {
    expect(await reservarExtimeTrasRetencion("OTRA", make().deps)).toEqual({ ok: false, code: "not_extime" });
    expect(await reservarExtimeTrasRetencion("SOL-1", make({ findHeldPaymentId: async () => null }).deps)).toEqual({ ok: false, code: "not_extime" });
    expect(await reservarExtimeTrasRetencion("SOL-1", make({ findRequest: async () => ({ ...req, tripId: "bbt-lon" }) }).deps)).toEqual({ ok: false, code: "not_extime" });
  });

  it("REQ-11174: con EXTIME_TOURCMS_ENABLED apagada el webhook no recibe gancho", () => {
    expect(extimeHeldHookFromEnv({})).toEqual({});
    expect(extimeHeldHookFromEnv({ EXTIME_TOURCMS_ENABLED: "false" })).toEqual({});
    expect(typeof extimeHeldHookFromEnv({ EXTIME_TOURCMS_ENABLED: "true" }).afterHeld).toBe("function");
  });
});
