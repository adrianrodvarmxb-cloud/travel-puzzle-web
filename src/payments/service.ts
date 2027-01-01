/** Pagos con Stripe: enlace de pago y webhook. Dependencias por parámetro (I/O fuera). */
import { conReintentos, FALLO } from "./settle";
import type { FxRates } from "@/trips/lib/money";
import { chargeAmount, buildCheckoutParams, sessionExpiry, type PayCurrency, type PaymentKind } from "./lib/checkout";
import { parsePaymentEvent } from "./lib/webhook";
import { buildPaymentLinkEmail, buildPaidCustomerEmail, buildPaidTeamEmail, buildHeldCustomerEmail, buildHeldTeamEmail } from "./lib/email";
import { TERMINOS } from "@/legal/lib/terminos";
import { reservaEnLinea } from "./lib/after-held";

// REQ-3523: razón social, nombre comercial, domicilio y RNT (primer párrafo de los términos publicados).
const datosEmpresa = (t: string) => t.split("\n")[0].trim();

export interface PayRequest { id: string; ref: string; tripTitle: string; email: string; firstName: string; language: string;
  date?: string | null; adults?: number; children?: number; infants?: number; // REQ-3523: para la constancia
  /** REQ-11331: notas de impuestos de la ficha (taxNotes), para la confirmación al cliente; opcionales. */
  avisos?: string[];
  /** REQ-10794: operador en destino de la reserva, si consta; sale «Servicio operado en destino por: X» en el comprobante. */
  operador?: string | null;
  /** REQ-11553: el viaje trae vuelo interno (liga de AirHelp en los correos del pago). */
  vueloInterno?: boolean }
type Mail = { to: string; subject: string; html: string; text: string };

export interface PaymentRow {
  id: string; requestId: string; kind: PaymentKind; amountCentavos: number; currency: "MXN";
  originalAmount: number; originalCurrency: PayCurrency; fxRate: number | null; fxCushionPct: number;
  stripeSessionId: string; checkoutUrl: string; expiresAt: Date; status: "pending";
}

export interface LinkDeps {
  enabled: boolean; now: Date; cushionPct: number; siteUrl: string; logoUrl: string;
  /** REQ-11178 REQ-11389: WhatsApp del sitio (WHATSAPP_NUMBER) para el botón de Mila en los correos al cliente. */
  whatsapp?: string;
  newId(): string;
  findRequest(id: string): Promise<PayRequest | null>;
  getRates(): Promise<FxRates | null>;
  listPending(requestId: string): Promise<{ id: string; sessionId: string }[]>;
  expireSession(sessionId: string): Promise<unknown>;
  markReplaced(paymentId: string): Promise<unknown>;
  createSession(params: Record<string, string>): Promise<{ id: string; url: string }>;
  insertPayment(row: PaymentRow): Promise<unknown>;
  setRequestStatus(id: string, status: string): Promise<unknown>;
  sendCustomer(m: Mail): Promise<unknown>;
}

export type LinkResult =
  | { ok: true; url: string; centavos: number; /** REQ-11766: el enlace existe, pero su correo no salió. */ sinCorreo?: true }
  | { ok: false; code: "disabled" | "not_found" | "no_fx" | "invalid_amount" | "stripe_error" };

// REQ-159, REQ-115, REQ-116, REQ-118
export async function createPaymentLink(
  input: { requestId: string; amount: number; currency: PayCurrency; kind: PaymentKind; /** REQ-3482: retiene sin cobrar. */ hold?: boolean; /** REQ-11382 */ cancelPath?: string | null; /** REQ-11701 */ guardarTarjeta?: { customer: string | null; userId?: string | null } },
  d: LinkDeps
): Promise<LinkResult> {
  if (!d.enabled) return { ok: false, code: "disabled" };
  const req = await d.findRequest(input.requestId);
  if (!req) return { ok: false, code: "not_found" };
  const rates = input.currency === "MXN" ? null : await d.getRates();
  if (input.currency !== "MXN" && !rates) return { ok: false, code: "no_fx" };
  const charge = chargeAmount(input.amount, input.currency, rates, d.cushionPct);
  if (!charge) return { ok: false, code: "invalid_amount" };

  // REQ-116: un solo enlace vivo por solicitud.
  for (const p of await d.listPending(req.id)) {
    await d.expireSession(p.sessionId).catch((e) => console.warn(`[pagos] no se pudo vencer ${p.sessionId}:`, (e as Error).message));
    await d.markReplaced(p.id);
  }

  const paymentId = d.newId();
  const expiresAt = sessionExpiry(d.now);
  let session: { id: string; url: string };
  try {
    session = await d.createSession(
      buildCheckoutParams({ paymentId, requestId: req.id, ref: req.ref, tripTitle: req.tripTitle, kind: input.kind, centavos: charge.centavos, email: req.email, siteUrl: d.siteUrl, expiresAt, manualCapture: input.hold, cancelPath: input.cancelPath, guardarTarjeta: input.guardarTarjeta })
    );
  } catch (e) {
    console.error(`[pagos] Stripe no creó la sesión de ${req.ref}:`, (e as Error).message);
    return { ok: false, code: "stripe_error" };
  }

  await d.insertPayment({
    id: paymentId, requestId: req.id, kind: input.kind, amountCentavos: charge.centavos, currency: "MXN",
    originalAmount: input.amount, originalCurrency: input.currency, fxRate: charge.fxRate, fxCushionPct: input.currency === "MXN" ? 0 : d.cushionPct,
    stripeSessionId: session.id, checkoutUrl: session.url, expiresAt: new Date(expiresAt * 1000), status: "pending",
  });
  // REQ-3482: la retención redirige al cliente al checkout al enviar la solicitud: ni correo de enlace ni estado «Cotizada».
  if (input.hold) return { ok: true, url: session.url, centavos: charge.centavos };
  await d.setRequestStatus(req.id, "quoted");
  const mail = buildPaymentLinkEmail({ ref: req.ref, tripTitle: req.tripTitle, firstName: req.firstName, kind: input.kind, centavos: charge.centavos, original: { amount: input.amount, currency: input.currency } /* REQ-11458 */, logoUrl: d.logoUrl, avisos: req.avisos /* REQ-11331 */, whatsapp: d.whatsapp /* REQ-11178 */ }, session.url);
  // REQ-11766: si el correo falla, quien lo pidió se entera (antes el gestor decía «Enlace enviado al cliente»).
  const enviado = await d.sendCustomer({ to: req.email, ...mail }).then(() => true, (e) => { console.error(`[pagos] correo de enlace ${req.ref}:`, (e as Error).message); return false; });
  return { ok: true, url: session.url, centavos: charge.centavos, ...(enviado ? {} : { sinCorreo: true as const }) };
}

/** REQ-11458: monto y moneda del proveedor guardados con el pago (si los hay) para el «Equivale a …» del correo. */
const origen = (p: { originalAmount?: number | null; originalCurrency?: string | null }) =>
  p.originalAmount != null && p.originalCurrency ? { amount: Number(p.originalAmount), currency: p.originalCurrency } : null;

export interface WebhookDeps {
  /** REQ-11641: espera entre reintentos de D1 (inyectable en pruebas). */
  sleep?: (ms: number) => Promise<void>;
  enabled: boolean; secret: string; now: Date; siteUrl: string; logoUrl: string;
  /** REQ-11178 REQ-11389: WhatsApp del sitio (WHATSAPP_NUMBER) para el botón de Mila en los correos al cliente. */
  whatsapp?: string;
  verify(payload: string, header: string | null, secret: string, nowSeconds: number): Promise<boolean>;
  /** Pasa a "paid" solo si no lo estaba; devuelve el pago si cambió, null si ya estaba pagado o no existe. */
  markPaid(paymentId: string, data: { sessionId: string; paymentIntent: string | null; amountCentavos: number; paidAt: Date }): Promise<{ id: string; requestId: string; kind: PaymentKind; amountCentavos: number; /** REQ-11458 */ originalAmount?: number | null; originalCurrency?: string | null } | null>;
  markExpired(paymentId: string): Promise<unknown>;
  /** REQ-3482: pasa a «retenido» solo si no lo estaba; devuelve el pago si cambió, null si ya estaba retenido/pagado. Sin él, el aviso se ignora. */
  markHeld?(paymentId: string, data: { sessionId: string; paymentIntent: string | null; amountCentavos: number; heldAt: Date }): Promise<{ id: string; requestId: string; kind: PaymentKind; amountCentavos: number; /** REQ-11458 */ originalAmount?: number | null; originalCurrency?: string | null } | null>;
  findRequest(id: string): Promise<PayRequest | null>;
  setRequestStatus(id: string, status: string): Promise<unknown>;
  sendCustomer(m: Mail): Promise<unknown>;
  sendTeam(m: Omit<Mail, "to">): Promise<unknown>;
  /**
   * REQ-3419: compra directa (Big Bus por OCTO). Si devuelve true, la compra manda su propio correo (el boleto)
   * y se omite el «Recibimos tu pago» genérico. Sin este gancho, todo sigue igual.
   */
  afterPaid?(requestId: string): Promise<boolean>;
  /** REQ-3419: libera lo apartado cuando la sesión de Stripe vence sin pago. */
  afterExpired?(paymentId: string): Promise<unknown>;
  /**
   * REQ-10566: tras una retención nueva (ya con sus correos de REQ-3482), la reserva con el proveedor (Tangol,
   * `reserveAfterHold`). Recibe la ref de la solicitud. Sin este gancho, todo sigue igual; si falla, el aviso no se cae.
   */
  afterHeld?(ref: string): Promise<unknown>;
  /**
   * REQ-11252: aviso al PO por WhatsApp (y correo) con los datos para pedir la reserva al proveedor, mientras no exista la
   * solicitud automática (REQ-11153). Sin él, todo sigue igual; si falla, la retención y los demás avisos no se caen.
   */
  /** REQ-11701 (PR 3b): liga el cliente de Stripe a la cuenta solo si aún no tiene uno. */
  guardarClienteStripe?(userId: string, customer: string): Promise<unknown>;
  /** REQ-11701 (dictamen 21-12-2026): el cliente autorizó su viaje; true si se registró ahora, false si ya estaba. Sin él, se ignora. */
  autorizoViaje?(ev: { folio: string; sessionId: string; paymentIntent: string }): Promise<boolean>;
  /** REQ-11701 (condición 4): pago del enlace de 24 h de una pieza; true si cerró el cargo ahora, false si ya estaba. Sin él, se ignora. */
  piezaPagada?(ev: { folio: string; itemId: string; paymentIntent: string | null }): Promise<boolean>;
  avisoPOHeld?(held: { requestId: string; amountCentavos: number; heldAt: Date }): Promise<unknown>;
  /** REQ-11383: «te confirmamos antes del …» para el correo de la retención (tras afterHeld). Sin él o si falla, el texto de siempre. */
  plazoRetencion?(ref: string, heldAt: Date, idioma?: string | null): Promise<string | null>;
  /**
   * REQ-11425 (REQ-10613): registra un reembolso total avisado por Stripe: el pago pasa de «paid» a «refunded» solo si no lo
   * estaba. Busca por `paymentId` o, sin él, por la intención de pago. Devuelve el pago si cambió; null si ya estaba o no es
   * del sitio. Solo registra: no mueve dinero, no cambia la solicitud ni manda correos. Sin él, el aviso se ignora.
   */
  markRefundedByStripe?(ref: { paymentId: string | null; paymentIntent: string }): Promise<{ id: string; requestId: string } | null>;
  /** REQ-11425 (REQ-10613): igual, para la retención cancelada en Stripe: de «held» a «released». */
  markReleasedByStripe?(ref: { paymentId: string | null; paymentIntent: string }): Promise<{ id: string; requestId: string } | null>;
}

/**
 * REQ-11641: ya marcado el pago, el reintento de Stripe sale como «duplicate»; por eso una falla de la base aquí no se
 * deja subir. Se reintenta, se avisa al equipo con el identificador del pago y se sigue con lo que se pueda.
 */
async function trasMarcarPago(d: WebhookDeps, p: { id: string; requestId: string }, status: "held" | "paid") {
  const avisar = (subject: string, detalle: string) =>
    d.sendTeam({ subject, text: `${detalle}\nPago ${p.id} · solicitud ${p.requestId} · revisa ${d.siteUrl}/admin/solicitudes`, html: `<p>${detalle}</p><p>Pago ${p.id} · solicitud ${p.requestId}</p>` })
      .catch((e) => console.error(`[pagos] aviso sin anotar ${p.id}:`, (e as Error).message));
  if ((await conReintentos(() => d.setRequestStatus(p.requestId, status), d.sleep)) === FALLO) {
    await avisar("Pago sin anotar en la solicitud", `Stripe avisó «${status}» y la solicitud no se pudo actualizar; corrige su estado a mano.`);
  }
  const req = await conReintentos(() => d.findRequest(p.requestId), d.sleep);
  if (req !== FALLO) return req;
  await avisar("Pago sin anotar: no se pudo leer la solicitud", `Stripe avisó «${status}» y no se pudo leer la solicitud: el cliente no recibió correo y no se pidió nada al proveedor.`);
  return null;
}

export type WebhookResult = "disabled" | "invalid" | "ignored" | "paid" | "held" | "authorized" | "duplicate" | "expired" | "refunded" | "refund_partial" | "released";

// REQ-117, REQ-118
export async function handleStripeWebhook(payload: string, signature: string | null, d: WebhookDeps): Promise<WebhookResult> {
  if (!d.enabled) return "disabled";
  if (!(await d.verify(payload, signature, d.secret, Math.floor(d.now.getTime() / 1000)))) return "invalid";
  let event: unknown;
  try { event = JSON.parse(payload); } catch { return "ignored"; }
  const ev = parsePaymentEvent(event);
  // REQ-11425 (REQ-10613): reembolsos y liberaciones avisados por Stripe. Solo se registran en el pago; si guardar falla,
  // el error sube y Stripe reintenta. El reembolso parcial deja el pago «cobrado» (lo lleva la liquidación del reembolso).
  if (ev.type === "refunded") {
    if (!d.markRefundedByStripe) return "ignored";
    if (!ev.full) {
      console.log(`[pagos] reembolso parcial en Stripe ${ev.paymentIntent}: ${ev.refundedCentavos}/${ev.amountCentavos} centavos`);
      return "refund_partial";
    }
    const r = await d.markRefundedByStripe({ paymentId: ev.paymentId, paymentIntent: ev.paymentIntent });
    if (!r) return "duplicate";
    console.log(`[pagos] reembolso registrado por aviso de Stripe: pago ${r.id} (solicitud ${r.requestId})`);
    return "refunded";
  }
  if (ev.type === "released") {
    if (!d.markReleasedByStripe) return "ignored";
    const r = await d.markReleasedByStripe({ paymentId: ev.paymentId, paymentIntent: ev.paymentIntent });
    if (!r) return "duplicate";
    console.log(`[pagos] liberación registrada por aviso de Stripe (${ev.reason ?? "sin motivo"}): pago ${r.id} (solicitud ${r.requestId})`);
    return "released";
  }
  if (ev.type === "autorizado") {
    if (!d.autorizoViaje) return "ignored";
    return (await d.autorizoViaje(ev)) ? "authorized" : "duplicate"; // si falla, el error sube y Stripe reintenta
  }
  if (ev.type === "pieza_pagada") {
    if (!d.piezaPagada) return "ignored";
    return (await d.piezaPagada(ev)) ? "paid" : "duplicate"; // si falla, el error sube y Stripe reintenta
  }
  if (ev.type === "expired") {
    await d.markExpired(ev.paymentId);
    // REQ-3419
    await d.afterExpired?.(ev.paymentId).catch((e) => console.error(`[pagos] liberar apartado ${ev.paymentId}:`, (e as Error).message));
    return "expired";
  }
  if (ev.type === "held") {
    // REQ-3482: tarjeta retenida, todavía sin cobro; el cobro o la liberación llegan al confirmar con el proveedor.
    if (!d.markHeld) return "ignored";
    const heldNow = await d.markHeld(ev.paymentId, { sessionId: ev.sessionId, paymentIntent: ev.paymentIntent, amountCentavos: ev.amountCentavos, heldAt: d.now });
    if (!heldNow) return "duplicate";
    // REQ-11701 (PR 3b): solo si el pago salió de una cuenta con sesión (metadata user_id que pone el sitio).
    if (ev.customer && ev.userId && d.guardarClienteStripe) {
      await d.guardarClienteStripe(ev.userId, ev.customer).catch((e) => console.error(`[pagos] guardar cliente de Stripe:`, (e as Error).message));
    }
    const hreq = await trasMarcarPago(d, heldNow, "held");
    if (hreq) {
      const info = { ref: hreq.ref, tripTitle: hreq.tripTitle, firstName: hreq.firstName, kind: heldNow.kind, centavos: heldNow.amountCentavos, original: origen(heldNow) /* REQ-11458 */, logoUrl: d.logoUrl, whatsapp: d.whatsapp /* REQ-11178 */, avisos: hreq.avisos /* REQ-11331 */, operador: hreq.operador ?? null /* REQ-10794 */, idioma: hreq.language /* REQ-11475 */, vueloInterno: hreq.vueloInterno /* REQ-11553 */ };
      // REQ-10566; REQ-11336: la reserva en línea va PRIMERO. Si Tangol confirmó y se cobró, el voucher (REQ-11325) es el único
      // correo al cliente (como los referentes): no sale el «retuvimos tu tarjeta». REQ-11340: si la reserva en línea tomó la
      // solicitud, tampoco el aviso «pídela al proveedor» (REQ-11252); el equipo recibe su aviso de siempre.
      let enLinea = { confirmada: false, atendida: false };
      if (d.afterHeld) {
        try { enLinea = reservaEnLinea(await d.afterHeld(hreq.ref)); } catch (e) { console.error(`[pagos] reserva tras retención ${hreq.ref}:`, (e as Error).message); }
      }
      const confirmarAntesDe = d.plazoRetencion ? await d.plazoRetencion(hreq.ref, d.now, hreq.language).catch(() => null) : null; // REQ-11383
      if (!enLinea.confirmada) await d.sendCustomer({ to: hreq.email, ...buildHeldCustomerEmail({ ...info, confirmarAntesDe }) }).catch((e) => console.error(`[pagos] correo retenida ${hreq.ref}:`, (e as Error).message));
      await d.sendTeam(buildHeldTeamEmail(info, `${d.siteUrl}/admin/solicitudes`)).catch((e) => console.error(`[pagos] aviso equipo retenida ${hreq.ref}:`, (e as Error).message));
      // REQ-11252
      if (d.avisoPOHeld && !enLinea.atendida) {
        try { await d.avisoPOHeld({ requestId: heldNow.requestId, amountCentavos: heldNow.amountCentavos, heldAt: d.now }); }
        catch (e) { console.error(`[pagos] aviso al PO retenida ${hreq.ref}:`, (e as Error).message); }
      }
    }
    return "held";
  }
  if (ev.type !== "paid") return "ignored";

  const changed = await d.markPaid(ev.paymentId, { sessionId: ev.sessionId, paymentIntent: ev.paymentIntent, amountCentavos: ev.amountCentavos, paidAt: d.now });
  if (!changed) return "duplicate";
  const req = await trasMarcarPago(d, changed, "paid");
  // REQ-3419: la compra directa confirma con el operador y manda el boleto.
  const handled = d.afterPaid ? await d.afterPaid(changed.requestId).catch((e) => { console.error(`[pagos] compra directa ${changed.requestId}:`, (e as Error).message); return false; }) : false;
  if (req) {
    // REQ-3523 (REQ-3388): constancia de contratación con los datos vigentes de la agencia (términos publicados).
    const personas = [req.adults && `${req.adults} adulto${req.adults === 1 ? "" : "s"}`, req.children && `${req.children} niño${req.children === 1 ? "" : "s"}`, req.infants && `${req.infants} infante${req.infants === 1 ? "" : "s"}`].filter(Boolean).join(", ");
    const info = { ref: req.ref, tripTitle: req.tripTitle, firstName: req.firstName, kind: changed.kind, centavos: changed.amountCentavos, original: origen(changed) /* REQ-11458 */, logoUrl: d.logoUrl, whatsapp: d.whatsapp /* REQ-11178 */,
      fecha: req.date ?? null, personas: personas || undefined, empresa: datosEmpresa(TERMINOS), siteUrl: d.siteUrl, avisos: req.avisos /* REQ-11331 */, operador: req.operador ?? null /* REQ-10794 */, vueloInterno: req.vueloInterno /* REQ-11553 */ };
    if (!handled) await d.sendCustomer({ to: req.email, ...buildPaidCustomerEmail(info) }).catch((e) => console.error(`[pagos] correo pagado ${req.ref}:`, (e as Error).message));
    await d.sendTeam(buildPaidTeamEmail(info, `${d.siteUrl}/admin/solicitudes`)).catch((e) => console.error(`[pagos] aviso equipo ${req.ref}:`, (e as Error).message));
  }
  return "paid";
}
