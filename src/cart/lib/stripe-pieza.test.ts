import { describe, expect, it } from "vitest";
import { sesionPieza, tarjetaMasNueva } from "./stripe-pieza";
import type { CartItem } from "./item";

const item = { id: "t1", cartId: "c1", providerId: "tangol", chargedBy: "Tangol", type: "tour", date: "2027-02-10" } as CartItem;
const urls = { successUrl: "https://travelpuzzle.com.mx/arma-tu-viaje?pago=ok", cancelUrl: "https://travelpuzzle.com.mx/arma-tu-viaje?pago=cancelado" };

describe("REQ-11701: sesión de Stripe por pieza del carrito (PR 2 de 4)", () => {
  it("REQ-11701: retiene (captura manual), ofrece guardar la tarjeta con la casilla de Stripe y crea el cliente la primera vez", () => {
    const p = sesionPieza({ item, nombre: "Minitrekking", montoCentavos: 185000, moneda: "MXN", clienteStripe: null, urls });
    expect(p).toMatchObject({
      mode: "payment", customer_creation: "always", "saved_payment_method_options[payment_method_save]": "enabled",
      "payment_intent_data[capture_method]": "manual", "line_items[0][price_data][currency]": "mxn",
      "line_items[0][price_data][unit_amount]": "185000", "line_items[0][quantity]": "1",
      "metadata[cartId]": "c1", "metadata[itemId]": "t1", "payment_intent_data[metadata][itemId]": "t1",
      success_url: urls.successUrl, cancel_url: urls.cancelUrl,
    });
    expect(p["line_items[0][price_data][product_data][name]"]).toBe("Minitrekking · Tangol");
    expect("setup_future_usage" in p || "payment_intent_data[setup_future_usage]" in p).toBe(false); // solo con la casilla (D15)
  });

  it("REQ-11701: con cliente de Stripe ya creado, la sesión lo usa (así Stripe rellena la tarjeta guardada: un toque)", () => {
    const p = sesionPieza({ item, nombre: "x", montoCentavos: 100, moneda: "USD", clienteStripe: "cus_123", urls });
    expect(p.customer).toBe("cus_123");
    expect("customer_creation" in p).toBe(false);
  });

  it("REQ-11701: monto inválido, moneda inválida o pieza sin carrito no arman sesión", () => {
    expect(() => sesionPieza({ item, nombre: "x", montoCentavos: 0, moneda: "MXN", clienteStripe: null, urls })).toThrow();
    expect(() => sesionPieza({ item, nombre: "x", montoCentavos: 10.5, moneda: "MXN", clienteStripe: null, urls })).toThrow();
    expect(() => sesionPieza({ item, nombre: "x", montoCentavos: 100, moneda: "pesos", clienteStripe: null, urls })).toThrow();
    expect(() => sesionPieza({ item: { ...item, cartId: undefined }, nombre: "x", montoCentavos: 100, moneda: "MXN", clienteStripe: null, urls })).toThrow();
    expect(() => sesionPieza({ item, nombre: "x", montoCentavos: 100, moneda: "MXN", clienteStripe: "otro", urls })).toThrow();
  });

  it("REQ-11701: de las tarjetas guardadas (permiso «always») toma la más nueva; sin tarjetas = null", () => {
    expect(tarjetaMasNueva({ data: [
      { created: 1, card: { brand: "visa", last4: "1111" }, allow_redisplay: "always" },
      { created: 3, card: { brand: "mastercard", last4: "4444" }, allow_redisplay: "always" },
      { created: 5, card: { brand: "amex", last4: "0005" }, allow_redisplay: "unspecified" },
    ] })).toEqual({ marca: "mastercard", ultimos4: "4444" });
    expect(tarjetaMasNueva({ data: [] })).toBeNull();
    expect(tarjetaMasNueva({ error: "x" })).toBeNull();
  });
});
