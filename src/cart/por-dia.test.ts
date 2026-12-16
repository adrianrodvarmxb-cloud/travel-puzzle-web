import { describe, expect, it, vi } from "vitest";
import { loadTripByDay } from "./por-dia";

const body = { ok: true, days: [{ date: "2027-01-16", lines: [{ ref: "t-1", date: "2027-01-16", title: "Lago", adults: 1, children: 0, quote: true, amount: null, currency: null }] }], totals: {}, quotes: 1 };

describe("Carga de «Tu viaje por día» (REQ-11163)", () => {
  it("REQ-11163: bandera apagada = no lee el carrito", async () => {
    const read = vi.fn();
    expect((await loadTripByDay(false, read)).empty).toBe(true);
    expect(read).not.toHaveBeenCalled();
  });
  it("REQ-11163: encendida lee y arma la vista; si la base falla, vacío y se registra", async () => {
    expect((await loadTripByDay(true, async () => ({ status: 200, body }))).days[0].items[0].price).toBe("Por cotizar");
    const log = vi.fn();
    expect((await loadTripByDay(true, async () => { throw new Error("d1"); }, log)).empty).toBe(true);
    expect(log).toHaveBeenCalledWith("d1");
    expect((await loadTripByDay(true, async () => ({ status: 404, body: null }))).empty).toBe(true);
  });
});
