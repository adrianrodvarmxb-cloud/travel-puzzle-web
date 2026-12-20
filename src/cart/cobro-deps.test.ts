import { describe, expect, it, vi } from "vitest";
import { abrirPagoPieza, botonDeCuenta } from "./cobro-deps";
import { cartFlags } from "./lib/flags";
import type { CartItem } from "./lib/item";

const item = { id: "t1", cartId: "c1", providerId: "tangol", chargedBy: "Tangol" } as CartItem;
const base = { item, nombre: "Minitrekking", montoCentavos: 185000, moneda: "MXN", cuentaId: "u1", urls: { successUrl: "https://a/ok", cancelUrl: "https://a/no" } };

describe("REQ-11701: abrir el pago de una pieza (PR 2 de 4)", () => {
  it("REQ-11701: CART_CHECKOUT_ON solo se enciende con \"true\" exacto (nace apagada)", () => {
    expect(cartFlags({}).checkout).toBe(false);
    expect(cartFlags({ CART_CHECKOUT_ON: "false" }).checkout).toBe(false);
    expect(cartFlags({ CART_CHECKOUT_ON: "true" }).checkout).toBe(true);
  });

  it("REQ-11701: con la bandera apagada no llama a Stripe", async () => {
    const createCheckoutSession = vi.fn();
    const r = await abrirPagoPieza(base, { checkoutOn: false, stripe: { createCheckoutSession }, clienteDe: async () => null });
    expect(r).toEqual({ ok: false, motivo: "apagado" });
    expect(createCheckoutSession).not.toHaveBeenCalled();
  });

  it("REQ-11701: con la bandera encendida abre la sesión retenida con el cliente de la cuenta y devuelve su url", async () => {
    const createCheckoutSession = vi.fn(async () => ({ id: "cs_1", url: "https://checkout.stripe.com/x" }));
    const r = await abrirPagoPieza(base, { checkoutOn: true, stripe: { createCheckoutSession }, clienteDe: async (id) => (id === "u1" ? "cus_7" : null) });
    expect(r).toEqual({ ok: true, sesion: "cs_1", url: "https://checkout.stripe.com/x" });
    const params = (createCheckoutSession.mock.calls[0] as unknown as [Record<string, string>])[0];
    expect(params.customer).toBe("cus_7");
    expect(params["payment_intent_data[capture_method]"]).toBe("manual");
  });

  it("REQ-11701: un monto inválido no llega a Stripe", async () => {
    const createCheckoutSession = vi.fn();
    const r = await abrirPagoPieza({ ...base, montoCentavos: 0 }, { checkoutOn: true, stripe: { createCheckoutSession }, clienteDe: async () => null });
    expect(r).toEqual({ ok: false, motivo: "invalido" });
    expect(createCheckoutSession).not.toHaveBeenCalled();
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
