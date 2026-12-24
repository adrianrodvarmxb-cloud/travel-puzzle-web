import { describe, it, expect, vi } from "vitest";
import { reserveAfterHold, type ReserveDeps } from "./booking";
import type { MakeBookingInput, MakeBookingResult, BookingDetailsResult } from "./lib/booking";
import type { SettleResult } from "../payments/settle";

const input: MakeBookingInput = {
  idempotencyKey: "TP-1001", bookingReference: "TP-1001", languageCode: "ESP", currency: "USD", contactEmail: "ana@example.com",
  travellers: [{ ageBand: "ADU", firstName: "Ana", lastName: "Prueba" }, { ageBand: "ADU", firstName: "Luis", lastName: "Prueba" }],
  tour: { tourId: 1234, optionCode: "68", date: "2027-01-15", currency: 1 },
};
const make = (o: Partial<MakeBookingResult>): MakeBookingResult => ({
  outcome: "doubtful", bookingReference: "TP-1001", bookingConfirmation: null, currency: "USD", totalRackAmount: 100, modoTest: true, tours: [], error: null, ...o,
});
const unknownDetails: BookingDetailsResult = { status: "unknown", bookingReference: null, bookingConfirmation: null, travelDate: null, total: null, currency: null, adu: null, child: null, inf: null, tours: [] };

function deps(o: Partial<ReserveDeps> = {}) {
  const d = {
    enabled: true,
    loadInput: vi.fn(async () => input),
    claim: vi.fn(async () => true),
    makeBooking: vi.fn(async () => make({ outcome: "confirmed", bookingConfirmation: "TG-1" })),
    getBookingDetails: vi.fn(async () => unknownDetails),
    settle: vi.fn(async (): Promise<SettleResult> => ({ ok: true, result: "captured", centavos: 180000 })),
    saveBooking: vi.fn(async () => undefined),
    notifyTeam: vi.fn(async () => undefined),
    ...o,
  };
  return d;
}

describe("REQ-10565: orquestador retener → MakeBooking → cobrar o liberar", () => {
  it("REQ-10565: apagado no hace nada", async () => {
    const d = deps({ enabled: false });
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: false, code: "disabled" });
    expect(d.makeBooking).not.toHaveBeenCalled();
  });

  it("REQ-10565: solicitud que no es de Tangol (sin datos de reserva) no llama a Tangol", async () => {
    const d = deps({ loadInput: vi.fn(async () => null) });
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: false, code: "not_tangol" });
    expect(d.claim).not.toHaveBeenCalled();
    expect(d.makeBooking).not.toHaveBeenCalled();
  });

  it("REQ-10565: ya intentada (webhook repetido) → nunca un segundo MakeBooking", async () => {
    const d = deps({ claim: vi.fn(async () => false) });
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: false, code: "duplicate" });
    expect(d.makeBooking).not.toHaveBeenCalled();
  });

  it("REQ-10565: confirmada → captura (REQ-3483) con la confirmación de Tangol y guarda la reserva CONFIRMED", async () => {
    const d = deps();
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: true, result: "captured", bookingConfirmation: "TG-1" });
    expect(d.settle).toHaveBeenCalledWith({ ref: "TP-1001", action: "capture", confirmation: { date: "2027-01-15", adults: 2, children: 0, infants: 0, amount: 100, currency: "USD" }, silenciarCliente: false });
    expect(d.saveBooking).toHaveBeenCalledWith({ ref: "TP-1001", status: "CONFIRMED", bookingConfirmation: "TG-1", modoTest: true });
    expect(d.getBookingDetails).not.toHaveBeenCalled();
  });

  it("REQ-10565: confirmada pero el cobro no coincide → queda reservada, sin cobrar, y el equipo recibe el aviso para el OK del PO", async () => {
    const d = deps({ settle: vi.fn(async (): Promise<SettleResult> => ({ ok: false, code: "needs_po", reasons: ["price_changed"] })) });
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: true, result: "needs_po", bookingConfirmation: "TG-1", reasons: ["price_changed"] });
    expect(d.saveBooking).toHaveBeenCalledWith({ ref: "TP-1001", status: "CONFIRMED", bookingConfirmation: "TG-1", modoTest: true });
    expect(d.notifyTeam).toHaveBeenCalledTimes(1);
    expect(vi.mocked(d.notifyTeam).mock.calls[0][0].subject).toContain("TP-1001");
  });

  it("REQ-10565: confirmada y la captura falla → CONFIRM_FAILED y aviso al equipo", async () => {
    const d = deps({ settle: vi.fn(async (): Promise<SettleResult> => ({ ok: false, code: "stripe_error" })) });
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: false, code: "confirm_failed", bookingConfirmation: "TG-1" });
    expect(d.saveBooking).toHaveBeenCalledWith({ ref: "TP-1001", status: "CONFIRM_FAILED", bookingConfirmation: "TG-1", modoTest: true });
    expect(d.notifyTeam).toHaveBeenCalledTimes(1);
  });

  it("REQ-10565: rechazada → libera la retención (G3 = A), guarda REJECTED y avisa con el error de Tangol", async () => {
    const d = deps({
      makeBooking: vi.fn(async () => make({ outcome: "rejected", error: { code: "E12", message: "Sin cupo" } })),
      settle: vi.fn(async (): Promise<SettleResult> => ({ ok: true, result: "released", centavos: 180000 })),
    });
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: true, result: "released" });
    expect(d.settle).toHaveBeenCalledWith({ ref: "TP-1001", action: "release", reason: "Tangol rechazó la reserva: E12 Sin cupo" });
    expect(d.saveBooking).toHaveBeenCalledWith({ ref: "TP-1001", status: "REJECTED", bookingConfirmation: null, modoTest: true });
    expect(vi.mocked(d.notifyTeam).mock.calls[0][0].text).toContain("E12 Sin cupo");
  });

  it("REQ-10565: dudosa → GetBookingDetails con la ref; si aparece CONFIRMED, cobra sin repetir MakeBooking", async () => {
    const d = deps({
      makeBooking: vi.fn(async () => make({ outcome: "doubtful" })),
      getBookingDetails: vi.fn(async () => ({ ...unknownDetails, status: "confirmed" as const, bookingConfirmation: "TG-9", travelDate: "2027-01-15", total: 100, currency: "USD", adu: 2, child: 0, inf: 0 })),
    });
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: true, result: "captured", bookingConfirmation: "TG-9" });
    expect(d.makeBooking).toHaveBeenCalledTimes(1);
    expect(d.getBookingDetails).toHaveBeenCalledWith({ bookingReference: "TP-1001" });
  });

  it("REQ-10565: MakeBooking lanza (tiempo, red) → se trata como dudosa y se consulta", async () => {
    const d = deps({ makeBooking: vi.fn(async () => { throw new Error("timeout"); }) });
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: false, code: "review" });
    expect(d.getBookingDetails).toHaveBeenCalledTimes(1);
    expect(d.makeBooking).toHaveBeenCalledTimes(1);
  });

  it("REQ-10565: dudosa y la consulta no aclara (o falla) → ni cobra ni libera: PENDING_REVIEW y aviso al equipo", async () => {
    const d = deps({ makeBooking: vi.fn(async () => make({ outcome: "doubtful" })), getBookingDetails: vi.fn(async () => { throw new Error("502"); }) });
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: false, code: "review" });
    expect(d.settle).not.toHaveBeenCalled();
    expect(d.saveBooking).toHaveBeenCalledWith({ ref: "TP-1001", status: "PENDING_REVIEW", bookingConfirmation: null, modoTest: true });
    expect(d.notifyTeam).toHaveBeenCalledTimes(1);
  });

  it("REQ-10565: si guardar o avisar falla, el resultado del cobro no cambia (nunca se tumba)", async () => {
    const d = deps({ saveBooking: vi.fn(async () => { throw new Error("D1"); }), notifyTeam: vi.fn(async () => { throw new Error("correo"); }) });
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: true, result: "captured", bookingConfirmation: "TG-1" });
  });

  it("REQ-10565 / REQ-1543: ningún aviso al equipo lleva neto ni comisión", async () => {
    const d = deps({ makeBooking: vi.fn(async () => make({ outcome: "rejected", error: { code: "E1", message: "x" } })) , settle: vi.fn(async (): Promise<SettleResult> => ({ ok: true, result: "released", centavos: 1 })) });
    await reserveAfterHold("TP-1001", d);
    const m = vi.mocked(d.notifyTeam).mock.calls[0][0];
    expect(`${m.subject} ${m.text}`).not.toMatch(/neto|comisi/i);
  });
});

describe("REQ-11325: el cliente recibe el voucher de Tangol cuando se cobró", () => {
  it("REQ-11336: con voucher cableado, el cobro va con silenciarCliente (el voucher es el único correo al cliente)", async () => {
    const d = deps({ notifyCustomer: vi.fn(async () => undefined) });
    await reserveAfterHold("TP-1001", d);
    expect(d.settle).toHaveBeenCalledWith(expect.objectContaining({ action: "capture", silenciarCliente: true }));
  });

  it("REQ-11325: con captured llama a notifyCustomer con ref, confirmación, centavos cobrados, lo enviado y la respuesta de Tangol", async () => {
    const made = make({ outcome: "confirmed", bookingConfirmation: "TG-1" });
    const notifyCustomer = vi.fn(async () => undefined);
    const d = deps({ makeBooking: vi.fn(async () => made), notifyCustomer });
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: true, result: "captured", bookingConfirmation: "TG-1" });
    expect(notifyCustomer).toHaveBeenCalledTimes(1);
    expect(notifyCustomer).toHaveBeenCalledWith({ ref: "TP-1001", bookingConfirmation: "TG-1", centavos: 180000, input, made });
  });

  it("REQ-11325: con needs_po, review, released o confirm_failed NO se manda el voucher", async () => {
    const cases: Partial<ReserveDeps>[] = [
      { settle: vi.fn(async (): Promise<SettleResult> => ({ ok: false, code: "needs_po", reasons: ["price_changed"] })) },
      { makeBooking: vi.fn(async () => make({ outcome: "doubtful" })) },
      { makeBooking: vi.fn(async () => make({ outcome: "rejected", error: { code: "E1", message: "x" } })), settle: vi.fn(async (): Promise<SettleResult> => ({ ok: true, result: "released", centavos: 1 })) },
      { settle: vi.fn(async (): Promise<SettleResult> => ({ ok: false, code: "stripe_error" })) },
    ];
    for (const c of cases) {
      const notifyCustomer = vi.fn(async () => undefined);
      await reserveAfterHold("TP-1001", deps({ ...c, notifyCustomer }));
      expect(notifyCustomer).not.toHaveBeenCalled();
    }
  });

  it("REQ-11325: si el correo al cliente falla, la reserva y el cobro no cambian; sin notifyCustomer tampoco falla", async () => {
    const d = deps({ notifyCustomer: vi.fn(async () => { throw new Error("resend"); }) });
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: true, result: "captured", bookingConfirmation: "TG-1" });
    expect(await reserveAfterHold("TP-1001", deps())).toEqual({ ok: true, result: "captured", bookingConfirmation: "TG-1" });
  });
});

describe("REQ-11641: cobrado y confirmado sin voucher", () => {
  it("REQ-11641: si el voucher falla, el equipo recibe el aviso para reenviarlo", async () => {
    const d = deps({ notifyCustomer: vi.fn(async () => { throw new Error("Resend 500"); }) });
    expect(await reserveAfterHold("TP-1001", d)).toEqual({ ok: true, result: "captured", bookingConfirmation: "TG-1" });
    expect(d.notifyTeam).toHaveBeenCalledWith(expect.objectContaining({ subject: "Tangol TP-1001: cobrada y confirmada, el voucher NO salió" }));
  });
});
