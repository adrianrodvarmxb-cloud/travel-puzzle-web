import { describe, expect, it, vi } from "vitest";
import { botonDeCuenta } from "./cobro-deps";
import { cartFlags } from "./lib/flags";


describe("REQ-11701: bandera y botón del cobro por pieza (PR 2 de 4)", () => {
  it("REQ-11701: CART_CHECKOUT_ON solo se enciende con \"true\" exacto (nace apagada)", () => {
    expect(cartFlags({}).checkout).toBe(false);
    expect(cartFlags({ CART_CHECKOUT_ON: "false" }).checkout).toBe(false);
    expect(cartFlags({ CART_CHECKOUT_ON: "true" }).checkout).toBe(true);
  });

  it("REQ-11701: el botón es de un toque solo si la cuenta tiene tarjeta guardada; si Stripe falla, cae al pago normal", async () => {
    const tarjetas = { data: [{ created: 2, allow_redisplay: "always", card: { brand: "visa", last4: "4242" } }] };
    expect(await botonDeCuenta("u1", { clienteDe: async () => "cus_7", stripe: { listCustomerCards: async () => tarjetas } }))
      .toEqual({ kind: "un_toque", marca: "visa", ultimos4: "4242" });
    expect(await botonDeCuenta("u1", { clienteDe: async () => null, stripe: { listCustomerCards: vi.fn() } }))
      .toEqual({ kind: "pago", ofreceGuardar: true });
    expect(await botonDeCuenta("u1", { clienteDe: async () => "cus_7", stripe: { listCustomerCards: async () => { throw new Error("x"); } } }))
      .toEqual({ kind: "pago", ofreceGuardar: true });
  });
});
