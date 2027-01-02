import { describe, it, expect } from "vitest";
import { verifyStripeSignature, parsePaymentEvent } from "./webhook";

const secret = "whsec_test_123";
async function sign(payload: string, t: number, key = secret) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`${t}.${payload}`));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

describe("verifyStripeSignature", () => {
  const payload = JSON.stringify({ id: "evt_1", type: "checkout.session.completed" });
  const now = 1800000000;

  it("REQ-117: firma correcta y reciente se acepta", async () => {
    const header = `t=${now},v1=${await sign(payload, now)}`;
    expect(await verifyStripeSignature(payload, header, secret, now)).toBe(true);
  });
  it("REQ-117: acepta si alguna de varias v1 coincide (rotación de secreto)", async () => {
    const header = `t=${now},v1=${"0".repeat(64)},v1=${await sign(payload, now)}`;
    expect(await verifyStripeSignature(payload, header, secret, now)).toBe(true);
  });
  it("REQ-117: firma con otro secreto se rechaza", async () => {
    const header = `t=${now},v1=${await sign(payload, now, "whsec_otro")}`;
    expect(await verifyStripeSignature(payload, header, secret, now)).toBe(false);
  });
  it("REQ-117: cuerpo alterado se rechaza", async () => {
    const header = `t=${now},v1=${await sign(payload, now)}`;
    expect(await verifyStripeSignature(payload + " ", header, secret, now)).toBe(false);
  });
  it("REQ-117: más de 5 min de diferencia se rechaza (repetición)", async () => {
    const old = now - 301;
    const header = `t=${old},v1=${await sign(payload, old)}`;
    expect(await verifyStripeSignature(payload, header, secret, now)).toBe(false);
  });
  it("REQ-117: encabezado vacío, mal formado o sin secreto se rechaza", async () => {
    expect(await verifyStripeSignature(payload, null, secret, now)).toBe(false);
    expect(await verifyStripeSignature(payload, "basura", secret, now)).toBe(false);
    expect(await verifyStripeSignature(payload, `t=${now},v1=${await sign(payload, now)}`, "", now)).toBe(false);
  });
});

describe("parsePaymentEvent", () => {
  const session = (over: Record<string, unknown> = {}) => ({
    id: "cs_test_1", payment_status: "paid", amount_total: 190600, currency: "mxn",
    payment_intent: "pi_1", metadata: { payment_id: "pay_1", request_id: "req_1", kind: "anticipo" }, ...over,
  });
  it("REQ-117: sesión completada y pagada → paid", () => {
    expect(parsePaymentEvent({ type: "checkout.session.completed", data: { object: session() } })).toEqual({
      type: "paid", paymentId: "pay_1", sessionId: "cs_test_1", amountCentavos: 190600, paymentIntent: "pi_1",
    });
  });
  it("REQ-117: sesión completada sin pagar todavía → ignore", () => {
    expect(parsePaymentEvent({ type: "checkout.session.completed", data: { object: session({ payment_status: "unpaid" }) } })).toEqual({ type: "ignore" });
  });
  it("REQ-117: sesión vencida → expired", () => {
    expect(parsePaymentEvent({ type: "checkout.session.expired", data: { object: session({ payment_status: "unpaid" }) } })).toEqual({
      type: "expired", paymentId: "pay_1", sessionId: "cs_test_1",
    });
  });
  it("REQ-117: eventos ajenos o sin payment_id → ignore", () => {
    expect(parsePaymentEvent({ type: "charge.refunded", data: { object: {} } })).toEqual({ type: "ignore" });
    expect(parsePaymentEvent({ type: "checkout.session.completed", data: { object: session({ metadata: {} }) } })).toEqual({ type: "ignore" });
    expect(parsePaymentEvent(null)).toEqual({ type: "ignore" });
  });
});

describe("parsePaymentEvent: retención", () => {
  const hold = (over: Record<string, unknown> = {}) => ({
    id: "cs_h1", payment_status: "unpaid", amount_total: 150000, currency: "mxn", payment_intent: "pi_h1",
    metadata: { payment_id: "pay_h1", request_id: "req_1", kind: "total", hold: "1" }, ...over,
  });
  it("REQ-11701: PR 3b: la cuenta con sesión (metadata user_id) viaja en el evento; sin ella, no", () => {
    const meta = { payment_id: "pay_h1", hold: "1", user_id: "u1" };
    expect(parsePaymentEvent({ type: "checkout.session.completed", data: { object: hold({ customer: "cus_7", metadata: meta }) } })).toMatchObject({ customer: "cus_7", userId: "u1" });
    expect(parsePaymentEvent({ type: "checkout.session.completed", data: { object: hold({ customer: "cus_7" }) } })).not.toHaveProperty("userId");
  });
  it("REQ-3482: sesión completada con la marca de retención → held (aunque Stripe diga unpaid)", () => {
    expect(parsePaymentEvent({ type: "checkout.session.completed", data: { object: hold() } })).toEqual({
      type: "held", paymentId: "pay_h1", sessionId: "cs_h1", amountCentavos: 150000, paymentIntent: "pi_h1",
    });
  });
  it("REQ-11701: la retención con tarjeta guardada trae el cliente de Stripe (para el botón de un toque)", () => {
    expect(parsePaymentEvent({ type: "checkout.session.completed", data: { object: hold({ customer: "cus_7" }) } })).toMatchObject({ type: "held", customer: "cus_7" });
    expect(parsePaymentEvent({ type: "checkout.session.completed", data: { object: hold({ customer: null }) } })).not.toHaveProperty("customer");
  });
  it("REQ-3482: la marca de retención gana sobre payment_status paid (nunca se toma por cobro)", () => {
    expect(parsePaymentEvent({ type: "checkout.session.completed", data: { object: hold({ payment_status: "paid" }) } }).type).toBe("held");
  });
  it("REQ-3482: sin la marca, 'unpaid' sigue siendo ignore", () => {
    expect(parsePaymentEvent({ type: "checkout.session.completed", data: { object: hold({ metadata: { payment_id: "pay_h1" } }) } })).toEqual({ type: "ignore" });
  });
});

describe("parsePaymentEvent: reembolsos y liberaciones (REQ-11425)", () => {
  const charge = (over: Record<string, unknown> = {}) => ({
    id: "ch_1", object: "charge", amount: 190600, amount_refunded: 190600, refunded: true, payment_intent: "pi_1",
    metadata: { payment_id: "pay_1" }, ...over,
  });
  const pi = (over: Record<string, unknown> = {}) => ({
    id: "pi_h1", object: "payment_intent", amount: 150000, status: "canceled", cancellation_reason: "requested_by_customer",
    metadata: { payment_id: "pay_h1", hold: "1" }, ...over,
  });
  it("REQ-11425: charge.refunded total → refunded con el pago, la intención y lo reembolsado", () => {
    expect(parsePaymentEvent({ type: "charge.refunded", data: { object: charge() } })).toEqual({
      type: "refunded", paymentId: "pay_1", paymentIntent: "pi_1", refundedCentavos: 190600, amountCentavos: 190600, full: true,
    });
  });
  it("REQ-11425: charge.refunded parcial → refunded con full=false", () => {
    expect(parsePaymentEvent({ type: "charge.refunded", data: { object: charge({ amount_refunded: 50000, refunded: false }) } })).toMatchObject({
      type: "refunded", refundedCentavos: 50000, full: false,
    });
  });
  it("REQ-11425: el cargo sin metadata se reconoce por su payment_intent (paymentId null)", () => {
    expect(parsePaymentEvent({ type: "charge.refunded", data: { object: charge({ metadata: {} }) } })).toMatchObject({ type: "refunded", paymentId: null, paymentIntent: "pi_1" });
  });
  it("REQ-11425: charge.refunded sin payment_intent → ignore (no es de un pago del sitio)", () => {
    expect(parsePaymentEvent({ type: "charge.refunded", data: { object: charge({ payment_intent: null }) } })).toEqual({ type: "ignore" });
  });
  it("REQ-11425: payment_intent.canceled → released con el pago, la intención y el motivo", () => {
    expect(parsePaymentEvent({ type: "payment_intent.canceled", data: { object: pi() } })).toEqual({
      type: "released", paymentId: "pay_h1", paymentIntent: "pi_h1", reason: "requested_by_customer",
    });
  });
  it("REQ-11425: payment_intent.canceled sin metadata ni motivo → released con paymentId y reason null", () => {
    expect(parsePaymentEvent({ type: "payment_intent.canceled", data: { object: pi({ metadata: {}, cancellation_reason: null }) } })).toEqual({
      type: "released", paymentId: null, paymentIntent: "pi_h1", reason: null,
    });
  });
  it("REQ-11425: un objeto que no es payment_intent no se toma por liberación", () => {
    expect(parsePaymentEvent({ type: "payment_intent.canceled", data: { object: { id: "cs_x", object: "checkout.session" } } })).toEqual({ type: "ignore" });
  });
});

describe("autorización del viaje del carrito (dictamen 21-12-2026)", () => {
  const ev = (o: Record<string, unknown>) => ({ type: "checkout.session.completed", data: { object: { id: "cs_1", mode: "payment", payment_status: "unpaid", payment_intent: "pi_1", metadata: { folio: "TPV-1", uso: "mismo_viaje" }, ...o } } });
  it("REQ-12537: la sesión del carrito con retención es «autorizado» con folio, sesión y PaymentIntent", () => {
    expect(parsePaymentEvent(ev({}))).toEqual({ type: "autorizado", folio: "TPV-1", sessionId: "cs_1", paymentIntent: "pi_1" });
  });
  it("REQ-12537: sin PaymentIntent, sin folio o de la sesión vieja que solo verificaba la tarjeta, se ignora", () => {
    expect(parsePaymentEvent(ev({ payment_intent: null }))).toEqual({ type: "ignore" });
    expect(parsePaymentEvent(ev({ metadata: { uso: "mismo_viaje" } }))).toEqual({ type: "ignore" });
    expect(parsePaymentEvent(ev({ mode: "setup", payment_intent: null, setup_intent: "seti_1" }))).toEqual({ type: "ignore" });
  });
});

describe("pago de una pieza del carrito por el enlace de 24 h (dictamen 21-12-2026, condición 4)", () => {
  const ev = (o: Record<string, unknown>) => ({ type: "checkout.session.completed", data: { object: { id: "cs_p1", mode: "payment", payment_status: "paid", payment_intent: "pi_link1", amount_total: 4850000,
    metadata: { uso: "pieza_carrito", folio: "TPV-20261221-9F3A1C2B", pieza: "raj8|2027-03-10" }, ...o } } });
  it("REQ-11701: la sesión pagada del enlace es «pieza_pagada» con folio, pieza e intención de pago", () => {
    expect(parsePaymentEvent(ev({}))).toEqual({ type: "pieza_pagada", folio: "TPV-20261221-9F3A1C2B", itemId: "raj8|2027-03-10", paymentIntent: "pi_link1" });
  });
  it("REQ-11701: sin pagar, sin folio o sin pieza se ignora", () => {
    expect(parsePaymentEvent(ev({ payment_status: "unpaid" }))).toEqual({ type: "ignore" });
    expect(parsePaymentEvent(ev({ metadata: { uso: "pieza_carrito", folio: "TPV-20261221-9F3A1C2B" } }))).toEqual({ type: "ignore" });
    expect(parsePaymentEvent({ ...ev({}), type: "checkout.session.expired" })).toEqual({ type: "ignore" });
  });
});
