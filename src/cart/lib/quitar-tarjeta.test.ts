import { describe, expect, it, vi } from "vitest";
import { idsDeTarjetas, quitarTarjetas } from "./quitar-tarjeta";

describe("Quitar tarjeta (dictamen 21-12-2026, condición 7)", () => {
  it("REQ-11701: toma solo ids de tarjeta bien formados de la respuesta de Stripe", () => {
    expect(idsDeTarjetas({ data: [{ id: "pm_1" }, { id: "x" }, {}, { id: "pm_2" }] })).toEqual(["pm_1", "pm_2"]);
    expect(idsDeTarjetas(null)).toEqual([]);
  });

  it("REQ-11701: desvincula todas las tarjetas del cliente, sin importar si eran del mismo viaje o para compras futuras", async () => {
    const desvincular = vi.fn(async () => {});
    const n = await quitarTarjetas("cus_A1", { listar: async () => ({ data: [{ id: "pm_1" }, { id: "pm_2" }] }), desvincular });
    expect(n).toBe(2);
    expect(desvincular.mock.calls).toEqual([["pm_1"], ["pm_2"]]);
  });

  it("REQ-11701: sin cliente de Stripe válido no llama a Stripe y no quita nada", async () => {
    const listar = vi.fn();
    expect(await quitarTarjetas(null, { listar, desvincular: vi.fn() })).toBe(0);
    expect(await quitarTarjetas("otro", { listar, desvincular: vi.fn() })).toBe(0);
    expect(listar).not.toHaveBeenCalled();
  });

  it("REQ-11701: si Stripe falla, el error sube (no se dice «quitada» sin quitarla)", async () => {
    await expect(quitarTarjetas("cus_A1", { listar: async () => ({ data: [{ id: "pm_1" }] }), desvincular: async () => { throw new Error("Stripe 500"); } })).rejects.toThrow("Stripe 500");
  });
});
