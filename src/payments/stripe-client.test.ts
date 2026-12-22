import { describe, it, expect, vi } from "vitest";
import { createStripeClient } from "./stripe-client";

function client(res: { ok?: boolean; status?: number; json?: unknown } = {}) {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => ({ ok: res.ok ?? true, status: res.status ?? 200, json: async () => res.json ?? { id: "pi_1", status: "succeeded" } }) as unknown as Response);
  return { fetch, stripe: createStripeClient({ secretKey: "sk_test_x", fetch }) };
}

describe("cliente de Stripe: cobrar y liberar una retención", () => {
  it("REQ-3483: capturar manda el monto a capturar y una llave de idempotencia", async () => {
    const { fetch, stripe } = client();
    await stripe.capturePaymentIntent("pi_1", 150000, "capture_pay_1");
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://api.stripe.com/v1/payment_intents/pi_1/capture");
    expect(String(init.body)).toBe("amount_to_capture=150000");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("capture_pay_1");
  });
  it("REQ-3483: liberar cancela el PaymentIntent con su llave de idempotencia", async () => {
    const { fetch, stripe } = client();
    await stripe.cancelPaymentIntent("pi_1", "release_pay_1");
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://api.stripe.com/v1/payment_intents/pi_1/cancel");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("release_pay_1");
  });
  it("REQ-3483: un error de Stripe lanza con su mensaje", async () => {
    const { stripe } = client({ ok: false, status: 400, json: { error: { message: "ya capturado" } } });
    await expect(stripe.capturePaymentIntent("pi_1", 1000, "k")).rejects.toThrow("Stripe 400: ya capturado");
  });
  it("REQ-11081: reembolsar manda el PaymentIntent a /refunds con su llave de idempotencia y devuelve el id", async () => {
    const { fetch, stripe } = client({ json: { id: "re_1", status: "succeeded" } });
    const r = await stripe.refundPaymentIntent("pi_1", "refund_pay_1");
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://api.stripe.com/v1/refunds");
    expect(String(init.body)).toBe("payment_intent=pi_1");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("refund_pay_1");
    expect(r).toEqual({ id: "re_1" });
  });
  it("REQ-11193: reembolso por monto (el % de la política) con llave de idempotencia", async () => {
    const { fetch, stripe } = client({ json: { id: "re_2" } });
    const r = await stripe.refundAmount("pi_1", 5000, "refund_pay_1");
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://api.stripe.com/v1/refunds");
    expect(String(init.body)).toBe("payment_intent=pi_1&amount=5000");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("refund_pay_1");
    expect(r).toEqual({ id: "re_2" });
  });
  it("REQ-159: crear una sesión sigue sin llave de idempotencia", async () => {
    const { fetch, stripe } = client({ json: { id: "cs_1", url: "https://checkout.stripe.com/c/pay/cs_1" } });
    await stripe.createCheckoutSession({ mode: "payment" });
    expect((fetch.mock.calls[0][1].headers as Record<string, string>)["Idempotency-Key"]).toBeUndefined();
  });
});

describe("REQ-11532: base de la API de Stripe para el staging de la prueba de carga", () => {
  const llamar = async (apiBase?: string) => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => ({ ok: true, status: 200, json: async () => ({ id: "cs_1", url: "https://x" }) }) as unknown as Response);
    await createStripeClient({ secretKey: "sk_test_x", fetch, apiBase }).createCheckoutSession({});
    return fetch.mock.calls[0][0];
  };
  it("REQ-11532: sin base, va a api.stripe.com como siempre", async () => {
    expect(await llamar()).toBe("https://api.stripe.com/v1/checkout/sessions");
  });
  it("REQ-11532: con el simulador local (127.0.0.1 o localhost), va al simulador", async () => {
    expect(await llamar("http://127.0.0.1:12111/v1/")).toBe("http://127.0.0.1:12111/v1/checkout/sessions");
    expect(await llamar("http://localhost:12111/v1")).toBe("http://localhost:12111/v1/checkout/sessions");
  });
  it("REQ-11532: una base que no es el simulador local se ignora (la llave nunca sale a otro host)", async () => {
    expect(await llamar("http://evil.example/v1")).toBe("https://api.stripe.com/v1/checkout/sessions");
    expect(await llamar("https://evil.example/v1")).toBe("https://api.stripe.com/v1/checkout/sessions");
    expect(await llamar("http://127.0.0.1.evil.example/v1")).toBe("https://api.stripe.com/v1/checkout/sessions");
    expect(await llamar("ftp://127.0.0.1/v1")).toBe("https://api.stripe.com/v1/checkout/sessions");
  });
});

describe("REQ-11701: tarjetas guardadas del cliente (botón de un toque del carrito)", () => {
  it("REQ-11701: lista las tarjetas del cliente con GET y la llave, sin cuerpo", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200 }));
    const r = await createStripeClient({ secretKey: "sk_test_x", fetch }).listCustomerCards("cus_9");
    expect(r).toEqual({ data: [] });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.stripe.com/v1/customers/cus_9/payment_methods?type=card&allow_redisplay=always&limit=10");
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk_test_x");
  });
  it("REQ-11701: un id que no es de cliente no llama a Stripe", async () => {
    const fetch = vi.fn();
    await expect(createStripeClient({ secretKey: "k", fetch }).listCustomerCards("../x")).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
  const cargo = { customer: "cus_A1", paymentMethod: "pm_A1", montoMxn: 48500, folio: "TPV-1", itemId: "raj8|2027-03-10" };
  it("REQ-11701: el cargo sin el cliente va por el monto exacto, con off_session y la llave folio+pieza", async () => {
    const { fetch, stripe } = client();
    expect(await stripe.chargeOffSession(cargo)).toEqual({ ok: true, paymentIntent: "pi_1" });
    const [, init] = fetch.mock.calls[0];
    expect(String(init.body)).toContain("amount=4850000&currency=mxn&customer=cus_A1&payment_method=pm_A1&off_session=true&confirm=true");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("cargo-TPV-1-raj8|2027-03-10");
  });
  it("REQ-11701: el «no» del banco (402) es rechazo; un 500, un 429 o la red caída suben: el cargo pudo haber pasado", async () => {
    expect(await client({ ok: false, status: 402, json: { error: { message: "card_declined" } } }).stripe.chargeOffSession(cargo)).toEqual({ ok: false });
    for (const status of [409, 429, 500, 503]) await expect(client({ ok: false, status }).stripe.chargeOffSession(cargo)).rejects.toThrow(`Stripe ${status}`);
    const caida = createStripeClient({ secretKey: "sk_test_x", fetch: async () => { throw new Error("timeout"); } });
    await expect(caida.chargeOffSession(cargo)).rejects.toThrow("timeout");
  });
  it("REQ-11701: lista todas las tarjetas del cliente y desvincula una; un id mal formado no llega a Stripe", async () => {
    const { fetch, stripe } = client({ json: { data: [{ id: "pm_1" }, { id: "x" }, {}, { id: "pm_2" }] } });
    expect(await stripe.listCardIds("cus_A1")).toEqual(["pm_1", "pm_2"]);
    expect(fetch.mock.calls[0][0]).toBe("https://api.stripe.com/v1/customers/cus_A1/payment_methods?type=card&limit=100");
    await stripe.detachPaymentMethod("pm_1");
    expect(fetch.mock.calls[1][0]).toBe("https://api.stripe.com/v1/payment_methods/pm_1/detach");
    await expect(stripe.listCardIds("otro")).rejects.toThrow();
    await expect(stripe.detachPaymentMethod("card/../x")).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
