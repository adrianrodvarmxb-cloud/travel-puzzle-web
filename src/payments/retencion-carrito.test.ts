import { describe, expect, it } from "vitest";
import { createStripeClient } from "./stripe-client";

/** Stripe falso: responde por método y ruta, y anota las llamadas. */
function stripe(rutas: Record<string, [number, unknown]>) {
  const llamadas: string[] = [];
  const c = createStripeClient({ secretKey: "sk_test_x", fetch: async (url, init) => {
    const k = `${init.method} ${url.replace("https://api.stripe.com/v1", "")}`;
    llamadas.push(k);
    const [status, body] = rutas[k] ?? [500, {}];
    return new Response(JSON.stringify(body), { status });
  } });
  return { c, llamadas };
}

describe("REQ-12537: lo retenido del carrito en Stripe", () => {
  it("REQ-12537: lee la tarjeta de una retención viva y no la de una que no retiene", async () => {
    const viva = stripe({ "GET /payment_intents/pi_1?expand[]=payment_method": [200, { status: "requires_capture", payment_method: { id: "pm_1", card: { last4: "4242" } } }] });
    expect(await viva.c.retrieveHoldCard("pi_1")).toEqual({ paymentMethod: "pm_1", ultimos4: "4242" });
    const muerta = stripe({ "GET /payment_intents/pi_1?expand[]=payment_method": [200, { status: "canceled", payment_method: { id: "pm_1", card: { last4: "4242" } } }] });
    expect(await muerta.c.retrieveHoldCard("pi_1")).toBeNull();
  });
  it("REQ-12537: al confirmar cobra lo retenido", async () => {
    const s = stripe({ "POST /payment_intents/pi_1/capture": [200, {}] });
    expect(await s.c.captureHold("pi_1", 100050, "k")).toEqual({ ok: true, paymentIntent: "pi_1" });
  });
  it("REQ-12537: si la captura falla, manda el estado real: ya cobrada = cobrada, liberada = no, otra cosa = no se sabe", async () => {
    const con = (status: string) => stripe({ "POST /payment_intents/pi_1/capture": [400, {}], "GET /payment_intents/pi_1": [200, { status }] }).c.captureHold("pi_1", 1, "k");
    expect(await con("succeeded")).toEqual({ ok: true, paymentIntent: "pi_1" });
    expect(await con("canceled")).toEqual({ ok: false });
    await expect(con("requires_capture")).rejects.toThrow();
  });
  it("REQ-12537: libera solo las retenciones vivas de ese cliente", async () => {
    const s = stripe({
      "GET /payment_intents?customer=cus_1&limit=100": [200, { data: [{ id: "pi_1", status: "requires_capture" }, { id: "pi_2", status: "succeeded" }] }],
      "POST /payment_intents/pi_1/cancel": [200, {}],
    });
    await s.c.releaseCustomerHolds("cus_1");
    expect(s.llamadas.filter((l) => l.startsWith("POST"))).toEqual(["POST /payment_intents/pi_1/cancel"]);
  });
});
