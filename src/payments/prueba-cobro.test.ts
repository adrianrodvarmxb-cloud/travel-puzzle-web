import { describe, expect, it, vi } from "vitest";
import { crearPrueba, estadoPrueba, reembolsarPrueba, PRUEBA_COBRO_MONTO_MXN, type PruebaCobroDeps, type PagoPrueba, type SolicitudPrueba } from "./prueba-cobro";
import { PRUEBA_TP } from "./lib/prueba-cobro";

const now = new Date("2026-12-05T08:00:00Z");
const reqPrueba: SolicitudPrueba = { id: "req_1", ref: "TP-1", status: "new", firstName: PRUEBA_TP.firstName, lastName: PRUEBA_TP.lastName, comments: `${PRUEBA_TP.marca} x` };
const reqCliente: SolicitudPrueba = { id: "req_2", ref: "TP-2", status: "paid", firstName: "Ana", lastName: "López", comments: "" };
const pagoTest: PagoPrueba = { id: "pay_1", requestId: "req_1", status: "paid", stripeSessionId: "cs_test_abc", paymentIntent: "pi_1", checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_abc", amountCentavos: 1000 };

function deps(over: Partial<PruebaCobroDeps> = {}): PruebaCobroDeps & { calls: string[] } {
  const calls: string[] = [];
  const pagos: Record<string, PagoPrueba> = { pay_1: { ...pagoTest } };
  const reqs: Record<string, SolicitudPrueba> = { req_1: { ...reqPrueba }, req_2: { ...reqCliente } };
  return {
    calls,
    now,
    teamEmail: "info@travelpuzzle.com.mx",
    findTripIdByCode: async (code) => (code === "IWP-PE-T01-029" ? "trip_1" : null),
    submit: async (input) => { calls.push(`submit:${input.email}:${input.firstName}`); return { ok: true, ref: "TP-1" }; },
    findRequestByRef: async (ref) => Object.values(reqs).find((r) => r.ref === ref) ?? null,
    findRequestById: async (id) => reqs[id] ?? null,
    createLink: async (i) => { calls.push(`link:${i.requestId}:${i.amount}:${i.currency}:${i.kind}`); pagos.pay_1 = { ...pagoTest, status: "pending", paymentIntent: null }; return { ok: true, url: pagoTest.checkoutUrl, centavos: 1000 }; },
    latestPaymentOfRequest: async (requestId) => Object.values(pagos).find((p) => p.requestId === requestId) ?? null,
    findPayment: async (id) => pagos[id] ?? null,
    refund: async (pi, key) => { calls.push(`refund:${pi}:${key}`); return { id: "re_1" }; },
    markRefunded: async (id) => { if (pagos[id]?.status !== "paid") return false; pagos[id].status = "refunded"; calls.push(`refunded:${id}`); return true; },
    setRequestStatus: async (id, status) => { calls.push(`status:${id}:${status}`); if (reqs[id]) reqs[id].status = status; },
    ...over,
  };
}

describe("REQ-11081: prueba automática de cobro (orquestación)", () => {
  it("REQ-11081: crear = solicitud «Prueba TP» al correo del equipo + enlace de $10 MXN anticipo, y reporta el modo de la sesión", async () => {
    const d = deps();
    const r = await crearPrueba({}, d);
    expect(r).toMatchObject({ ok: true, ref: "TP-1", requestId: "req_1", paymentId: "pay_1", sessionId: "cs_test_abc", modo: "test", centavos: 1000 });
    expect(d.calls).toEqual([`submit:info@travelpuzzle.com.mx:${PRUEBA_TP.firstName}`, `link:req_1:${PRUEBA_COBRO_MONTO_MXN}:MXN:anticipo`]);
  });

  it("REQ-11081: crear reporta «live» si la llave cargada es de producción (la prueba se detiene sin pagar)", async () => {
    const d = deps({ latestPaymentOfRequest: async () => ({ ...pagoTest, status: "pending", stripeSessionId: "cs_live_zzz" }) });
    const r = await crearPrueba({}, d);
    expect(r).toMatchObject({ ok: true, modo: "live" });
  });

  it("REQ-11081: crear falla limpio si no existe el viaje o el enlace no se pudo crear", async () => {
    expect(await crearPrueba({ code: "NO-EXISTE" }, deps())).toEqual({ ok: false, code: "trip_not_found", detail: "NO-EXISTE" });
    expect(await crearPrueba({}, deps({ createLink: async () => ({ ok: false, code: "stripe_error" }) }))).toEqual({ ok: false, code: "stripe_error" });
    expect(await crearPrueba({}, deps({ submit: async () => ({ ok: false, error: "x" }) }))).toEqual({ ok: false, code: "submit_failed", detail: "x" });
  });

  it("REQ-11081: estado devuelve pago y solicitud; nunca el de una solicitud de cliente", async () => {
    const d = deps();
    expect(await estadoPrueba("pay_1", d)).toEqual({ ok: true, paymentId: "pay_1", paymentStatus: "paid", paymentIntent: "pi_1", requestStatus: "new", ref: "TP-1", modo: "test" });
    expect(await estadoPrueba("nada", d)).toEqual({ ok: false, code: "payment_not_found" });
    const d2 = deps({ findPayment: async () => ({ ...pagoTest, requestId: "req_2" }) });
    expect(await estadoPrueba("pay_1", d2)).toEqual({ ok: false, code: "not_test_request" });
  });

  it("REQ-11081: reembolsa una sola vez (clave idempotente), marca «refunded» y cierra la solicitud; repetir no vuelve a llamar a Stripe", async () => {
    const d = deps();
    const r1 = await reembolsarPrueba("pay_1", d);
    expect(r1).toEqual({ ok: true, paymentId: "pay_1", refundId: "re_1", ref: "TP-1", yaReembolsado: false });
    const r2 = await reembolsarPrueba("pay_1", d);
    expect(r2).toMatchObject({ ok: true, yaReembolsado: true });
    expect(d.calls.filter((c) => c.startsWith("refund:"))).toEqual(["refund:pi_1:refund_pay_1"]);
    expect(d.calls).toContain("status:req_1:closed");
  });

  it("REQ-11081: nunca reembolsa una sesión en vivo, un pago no pagado ni una solicitud de cliente", async () => {
    expect(await reembolsarPrueba("pay_1", deps({ findPayment: async () => ({ ...pagoTest, stripeSessionId: "cs_live_1" }) }))).toEqual({ ok: false, code: "live" });
    expect(await reembolsarPrueba("pay_1", deps({ findPayment: async () => ({ ...pagoTest, status: "pending" }) }))).toEqual({ ok: false, code: "not_paid" });
    const refund = vi.fn(async () => ({ id: "re_x" }));
    expect(await reembolsarPrueba("pay_1", deps({ findPayment: async () => ({ ...pagoTest, requestId: "req_2" }), refund }))).toEqual({ ok: false, code: "not_test_request" });
    expect(refund).not.toHaveBeenCalled();
  });

  it("REQ-11081: si Stripe rechaza el reembolso, lo reporta y no marca nada", async () => {
    const d = deps({ refund: async () => { throw new Error("Stripe 402: charge_already_refunded"); } });
    expect(await reembolsarPrueba("pay_1", d)).toEqual({ ok: false, code: "stripe_error", detail: "Stripe 402: charge_already_refunded" });
    expect(d.calls.some((c) => c.startsWith("refunded:"))).toBe(false);
  });

  it("REQ-11120: con permiso en vivo reembolsa la prueba de $10 MXN; sin permiso o con más monto, no", async () => {
    const refund = vi.fn(async () => ({ id: "re_vivo" }));
    const vivo = { ...pagoTest, stripeSessionId: "cs_live_1", amountCentavos: 1000 };
    expect(await reembolsarPrueba("pay_1", deps({ findPayment: async () => vivo, refund }))).toEqual({ ok: false, code: "live" });
    expect(await reembolsarPrueba("pay_1", deps({ findPayment: async () => ({ ...vivo, amountCentavos: 5000 }), refund }), { vivo: true })).toEqual({ ok: false, code: "live" });
    expect(refund).not.toHaveBeenCalled();
    expect(await reembolsarPrueba("pay_1", deps({ findPayment: async () => vivo, refund }), { vivo: true })).toMatchObject({ ok: true, refundId: "re_vivo" });
    expect(refund).toHaveBeenCalledTimes(1);
  });
});
