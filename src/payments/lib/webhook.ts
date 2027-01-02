/** Webhook de Stripe: firma (https://docs.stripe.com/webhooks#verify-manually) y lectura del evento. Puro (WebCrypto). */

const TOLERANCE_SECONDS = 300;

function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Comparación en tiempo constante. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// REQ-117
export async function verifyStripeSignature(payload: string, header: string | null, secret: string, nowSeconds: number): Promise<boolean> {
  if (!header || !secret) return false;
  let t: number | null = null;
  const v1: string[] = [];
  for (const part of header.split(",")) {
    const [k, v] = part.split("=", 2);
    if (k === "t" && v && /^\d+$/.test(v)) t = Number(v);
    else if (k === "v1" && v) v1.push(v);
  }
  if (t === null || v1.length === 0) return false;
  if (Math.abs(nowSeconds - t) > TOLERANCE_SECONDS) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${payload}`)));
  return v1.some((s) => safeEqual(s, expected));
}

export type PaymentEvent =
  | { type: "paid"; paymentId: string; sessionId: string; amountCentavos: number; paymentIntent: string | null }
  /** REQ-11701: `customer`, el cliente de Stripe cuando la sesión ofreció guardar la tarjeta. */
  | { type: "held"; paymentId: string; sessionId: string; amountCentavos: number; paymentIntent: string | null; customer?: string; /** REQ-11701 (PR 3b) */ userId?: string }
  | { type: "expired"; paymentId: string; sessionId: string }
  /** REQ-11425: Stripe reembolsó un cargo (desde el sitio, Mila o el panel de Stripe). `full`: ya no queda nada por reembolsar. */
  | { type: "refunded"; paymentId: string | null; paymentIntent: string; refundedCentavos: number; amountCentavos: number; full: boolean }
  /** REQ-11425: Stripe canceló la intención de pago (retención liberada a mano o vencida a los 7 días). */
  | { type: "released"; paymentId: string | null; paymentIntent: string; reason: string | null }
  /** REQ-11701 (dictamen 21-12-2026): el cliente autorizó su viaje (el monto quedó retenido, REQ-12537); el folio está en la metadata. */
  | { type: "autorizado"; folio: string; sessionId: string; paymentIntent: string }
  /** REQ-11701 (condición 4): el cliente pagó con su clic el enlace de 24 h de una pieza que su banco había rechazado. */
  | { type: "pieza_pagada"; folio: string; itemId: string; paymentIntent: string | null }
  | { type: "ignore" };

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const metaPaymentId = (o: Record<string, unknown>) => str((o.metadata as Record<string, unknown> | undefined)?.payment_id);

// REQ-11425 (REQ-10613): reembolsos y liberaciones. Se reconocen por el payment_id de la metadata o, si el cargo no la
// trae, por la intención de pago que el sitio guardó al cobrar o retener.
function parseMoneyBack(type: string, o: Record<string, unknown>): PaymentEvent | null {
  if (type === "charge.refunded") {
    const paymentIntent = str(o.payment_intent);
    if (!paymentIntent) return { type: "ignore" };
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
    return { type: "refunded", paymentId: metaPaymentId(o), paymentIntent, refundedCentavos: num(o.amount_refunded), amountCentavos: num(o.amount), full: o.refunded === true };
  }
  if (type === "payment_intent.canceled") {
    const paymentIntent = str(o.id);
    if (o.object !== "payment_intent" || !paymentIntent) return { type: "ignore" };
    return { type: "released", paymentId: metaPaymentId(o), paymentIntent, reason: str(o.cancellation_reason) };
  }
  return null;
}

// REQ-117
export function parsePaymentEvent(event: unknown): PaymentEvent {
  const e = event as { type?: string; data?: { object?: Record<string, unknown> } } | null;
  const o = e?.data?.object;
  if (!e || !o) return { type: "ignore" };
  const back = parseMoneyBack(String(e.type ?? ""), o); // REQ-11425
  if (back) return back;
  const m0 = (o.metadata as Record<string, unknown> | undefined) ?? {};
  // REQ-11701 REQ-12537: autorización del viaje del carrito: retiene, no cobra.
  if (e.type === "checkout.session.completed" && o.mode === "payment" && m0.uso === "mismo_viaje") {
    const folio = str(m0.folio), sessionId = str(o.id), paymentIntent = str(o.payment_intent);
    return folio && sessionId && paymentIntent ? { type: "autorizado", folio, sessionId, paymentIntent } : { type: "ignore" };
  }
  // REQ-11701: pago de una pieza del carrito por su enlace de 24 h (no tiene Payment: se registra en CarritoCargo).
  if (m0.uso === "pieza_carrito") {
    const folio = str(m0.folio), itemId = str(m0.pieza);
    const pagada = (e.type === "checkout.session.completed" || e.type === "checkout.session.async_payment_succeeded") && o.payment_status === "paid";
    return pagada && folio && itemId ? { type: "pieza_pagada", folio, itemId, paymentIntent: str(o.payment_intent) ?? null } : { type: "ignore" };
  }
  const paymentId = m0.payment_id;
  const sessionId = o.id;
  if (typeof paymentId !== "string" || !paymentId || typeof sessionId !== "string") return { type: "ignore" };
  const meta = o.metadata as Record<string, unknown>;
  // REQ-3482: la tarjeta quedó retenida (captura manual): nunca se toma por un cobro, diga lo que diga payment_status.
  if (e.type === "checkout.session.completed" && meta.hold === "1") {
    return {
      type: "held", paymentId, sessionId,
      amountCentavos: typeof o.amount_total === "number" ? o.amount_total : 0,
      paymentIntent: typeof o.payment_intent === "string" ? o.payment_intent : null,
      ...(str(o.customer) ? { customer: str(o.customer) as string } : {}), // REQ-11701
      ...(str(meta.user_id) ? { userId: str(meta.user_id) as string } : {}), // REQ-11701 (PR 3b)
    };
  }
  if (e.type === "checkout.session.completed" || e.type === "checkout.session.async_payment_succeeded") {
    if (o.payment_status !== "paid") return { type: "ignore" };
    return {
      type: "paid", paymentId, sessionId,
      amountCentavos: typeof o.amount_total === "number" ? o.amount_total : 0,
      paymentIntent: typeof o.payment_intent === "string" ? o.payment_intent : null,
    };
  }
  if (e.type === "checkout.session.expired") return { type: "expired", paymentId, sessionId };
  return { type: "ignore" };
}
