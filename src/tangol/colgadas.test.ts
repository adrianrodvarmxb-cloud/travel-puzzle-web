import { describe, it, expect, vi } from "vitest";
import { revisarColgadas, type ColgadasDeps } from "./colgadas";
import type { MakeBookingInput } from "./lib/booking";

const now = new Date("2026-12-12T18:00:00Z");
const input: MakeBookingInput = {
  idempotencyKey: "k", bookingReference: "SOL-1", languageCode: "ESP", currency: "USD", contactEmail: "a@x.com",
  travellers: [{ ageBand: "ADU", firstName: "Ana", lastName: "P" }], tour: { tourId: 1, optionCode: "68", date: "2027-01-15", currency: 1 },
};
const details = { status: "confirmed" as const, bookingReference: "SOL-1", bookingConfirmation: "OX2528", travelDate: "2027-01-15", total: 50, currency: "USD", adu: 1, child: 0, inf: 0, tours: [] };

function mk(over: Partial<ColgadasDeps> = {}): ColgadasDeps {
  return {
    enabled: true, now,
    listReserving: vi.fn(async () => [{ uuid: "tangol:SOL-1", updatedAt: "2026-12-12 17:00:00" }, { uuid: "tangol:SOL-2", updatedAt: "2026-12-12 17:55:00" }]),
    loadInput: vi.fn(async () => input),
    getBookingDetails: vi.fn(async () => details),
    marcar: vi.fn(async () => true),
    avisar: vi.fn(async () => undefined),
    ...over,
  };
}

describe("REQ-11345: revisión de reservas de Tangol colgadas en RESERVING", () => {
  it("REQ-11345: apagado no hace nada", async () => {
    const d = mk({ enabled: false });
    expect(await revisarColgadas(d)).toEqual({ skipped: "disabled" });
    expect(d.listReserving).not.toHaveBeenCalled();
  });
  it("REQ-11345: consulta GetBookingDetails (solo lectura) de las de más de 15 min, marca CONFIRMED y avisa; no toca las recientes", async () => {
    const d = mk();
    expect(await revisarColgadas(d)).toEqual({ revisadas: 1, fallidas: 0 });
    expect(d.getBookingDetails).toHaveBeenCalledTimes(1);
    expect(d.getBookingDetails).toHaveBeenCalledWith({ bookingReference: "SOL-1" });
    expect(d.marcar).toHaveBeenCalledWith("tangol:SOL-1", "CONFIRMED", "OX2528");
    expect((d.avisar as any).mock.calls[0][1]).toContain("OX2528");
  });
  it("REQ-11345: no cobra ni libera: las dependencias no tienen cómo (sin settle)", async () => {
    const d = mk();
    await revisarColgadas(d);
    expect(Object.keys(d)).not.toContain("settle");
  });
  it("REQ-11345: si otra corrida ya la marcó (marcar=false), no repite el aviso", async () => {
    const d = mk({ marcar: vi.fn(async () => false) });
    await revisarColgadas(d);
    expect(d.avisar).not.toHaveBeenCalled();
  });
  it("REQ-11345: si GetBookingDetails falla, queda en revisión (PENDING_REVIEW) y avisa", async () => {
    const d = mk({ getBookingDetails: vi.fn(async () => { throw new Error("timeout"); }) });
    await revisarColgadas(d);
    expect(d.marcar).toHaveBeenCalledWith("tangol:SOL-1", "PENDING_REVIEW", null);
    expect(d.avisar).toHaveBeenCalledTimes(1);
  });
  it("REQ-11345: sin datos de la solicitud no consulta a Tangol: revisión a mano", async () => {
    const d = mk({ loadInput: vi.fn(async () => null) });
    await revisarColgadas(d);
    expect(d.getBookingDetails).not.toHaveBeenCalled();
    expect(d.marcar).toHaveBeenCalledWith("tangol:SOL-1", "PENDING_REVIEW", null);
  });
  it("REQ-11345: un fallo al marcar no detiene a las demás", async () => {
    const d = mk({
      listReserving: vi.fn(async () => [{ uuid: "tangol:SOL-1", updatedAt: "2026-12-12 17:00:00" }, { uuid: "tangol:SOL-3", updatedAt: "2026-12-12 16:00:00" }]),
      marcar: vi.fn().mockRejectedValueOnce(new Error("db")).mockResolvedValue(true),
    });
    expect(await revisarColgadas(d)).toEqual({ revisadas: 1, fallidas: 1 });
  });
});
