import { describe, expect, it, vi } from "vitest";
import { pruebaCobro } from "./prueba-cobro-route";
import type { PruebaCobroDeps } from "./prueba-cobro";
import { PRUEBA_TP } from "./lib/prueba-cobro";

const TOKEN = "t".repeat(32);
const ON = { PRUEBA_COBRO_ON: "true", PRUEBA_COBRO_TOKEN: TOKEN, STRIPE_ENABLED: "true", STRIPE_SECRET_KEY: "sk_test_x" };

const deps = (): PruebaCobroDeps => ({
  now: new Date("2026-12-05T08:00:00Z"), teamEmail: "info@travelpuzzle.com.mx",
  findTripIdByCode: async () => "trip_1",
  submit: async () => ({ ok: true, ref: "TP-1" }),
  findRequestByRef: async () => ({ id: "req_1", ref: "TP-1", status: "new", firstName: PRUEBA_TP.firstName, lastName: PRUEBA_TP.lastName, comments: PRUEBA_TP.marca }),
  findRequestById: async () => ({ id: "req_1", ref: "TP-1", status: "new", firstName: PRUEBA_TP.firstName, lastName: PRUEBA_TP.lastName, comments: PRUEBA_TP.marca }),
  createLink: async () => ({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_1", centavos: 1000 }),
  latestPaymentOfRequest: async () => ({ id: "pay_1", requestId: "req_1", status: "pending", stripeSessionId: "cs_test_1", paymentIntent: null, checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_1", amountCentavos: 1000 }),
  findPayment: async () => ({ id: "pay_1", requestId: "req_1", status: "paid", stripeSessionId: "cs_test_1", paymentIntent: "pi_1", checkoutUrl: "u", amountCentavos: 1000 }),
  refund: async () => ({ id: "re_1" }),
  markRefunded: async () => true,
  setRequestStatus: async () => undefined,
});

const post = (json: unknown, auth: string | null = `Bearer ${TOKEN}`) =>
  new Request("https://travelpuzzle.com.mx/api/ops/prueba-cobro", { method: "POST", headers: auth ? { authorization: auth, "content-type": "application/json" } : {}, body: JSON.stringify(json) });

describe("REQ-11081: POST /api/ops/prueba-cobro", () => {
  it("REQ-11081: con la bandera apagada o sin llave cargada responde 404 y no carga dependencias", async () => {
    const cargar = vi.fn(async () => deps());
    expect((await pruebaCobro(post({ action: "crear" }), cargar, { ...ON, PRUEBA_COBRO_ON: "false" })).status).toBe(404);
    expect((await pruebaCobro(post({ action: "crear" }), cargar, { ...ON, PRUEBA_COBRO_TOKEN: undefined })).status).toBe(404);
    expect((await pruebaCobro(post({ action: "crear" }), cargar, { ...ON, STRIPE_ENABLED: "false" })).status).toBe(404);
    // REQ-11089: con la llave en vivo la ruta no existe aunque la bandera esté encendida.
    expect((await pruebaCobro(post({ action: "crear" }), cargar, { ...ON, STRIPE_SECRET_KEY: "sk_live_x" })).status).toBe(404);
    expect(cargar).not.toHaveBeenCalled();
  });
  it("REQ-11081: con la bandera encendida pero llave incorrecta o ausente responde 401", async () => {
    const cargar = vi.fn(async () => deps());
    expect((await pruebaCobro(post({ action: "crear" }, "Bearer " + "x".repeat(32)), cargar, ON)).status).toBe(401);
    expect((await pruebaCobro(post({ action: "crear" }, null), cargar, ON)).status).toBe(401);
    expect(cargar).not.toHaveBeenCalled();
  });
  it("REQ-11081: cuerpo inválido responde 400", async () => {
    expect((await pruebaCobro(post({ action: "pagar" }), async () => deps(), ON)).status).toBe(400);
  });
  it("REQ-11081: crear devuelve la solicitud, el enlace y el modo; sin caché", async () => {
    const res = await pruebaCobro(post({ action: "crear" }), async () => deps(), ON);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ ok: true, ref: "TP-1", paymentId: "pay_1", modo: "test", checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_1" });
  });
  it("REQ-11081: estado y reembolsar responden por paymentId; los códigos de error llevan su estado HTTP", async () => {
    expect(await (await pruebaCobro(post({ action: "estado", paymentId: "pay_1" }), async () => deps(), ON)).json()).toMatchObject({ ok: true, paymentStatus: "paid", requestStatus: "new" });
    expect(await (await pruebaCobro(post({ action: "reembolsar", paymentId: "pay_1" }), async () => deps(), ON)).json()).toMatchObject({ ok: true, refundId: "re_1" });
    const live = async () => ({ ...deps(), findPayment: async () => ({ id: "pay_1", requestId: "req_1", status: "paid", stripeSessionId: "cs_live_1", paymentIntent: "pi_1", checkoutUrl: "u", amountCentavos: 1000 }) });
    expect((await pruebaCobro(post({ action: "reembolsar", paymentId: "pay_1" }), live, ON)).status).toBe(409);
    const sinPago = async () => ({ ...deps(), findPayment: async () => null });
    expect((await pruebaCobro(post({ action: "estado", paymentId: "pay_x" }), sinPago, ON)).status).toBe(404);
  });
});
