/** Dependencias reales de pagos: D1 (Prisma), Stripe, Banxico y Resend. */
import { getPrisma } from "@/lib/prisma";
import { sendEmail } from "@/notifications/resend";
import { loadFx } from "@/trips/public-load";
import { fxCushionPct } from "@/trips/lib/money";
import { taxNotes } from "@/trips/lib/tax-notice"; // REQ-11331
import { createStripeClient } from "./stripe-client";
import { isStripeEnabled, type PaymentKind, type PayCurrency } from "./lib/checkout";
import { isHoldEnabled } from "./lib/hold";
import { verifyStripeSignature } from "./lib/webhook";
import { createPaymentLink, type LinkDeps, type WebhookDeps, type PayRequest } from "./service";
import type { HoldDeps } from "./hold";
import type { SettleDeps } from "./settle";
import type { SweepDeps } from "./hold-sweep";
import { purchaseHooksFromEnv } from "@/octo/deps";
import { tangolHeldHookFromEnv } from "@/tangol/booking-deps";
import { extimeHeldHookFromEnv } from "@/tourcms/reserva-deps"; // REQ-11174
import { avisoPOReservaDeps, plazoRetencionDeps, reservaHeldHook, reservaPiezasHook } from "@/reservas-proveedor/deps";
import { componerAfterHeld } from "./lib/after-held";
import { avisarAlPO } from "@/proveedores/aviso-po";
import { leerDestinos } from "@/proveedores/lib/destinos-po";
import { avisarPORetencion } from "./held-po";
import { conWhatsAppPO } from "@/notifications/whatsapp-po";
import { voucherCobroPO } from "@/tangol/lib/voucher-po";
import { avisoMilaPostcompra } from "@/acompanamiento/aviso-mila"; // REQ-11415
import { reservaVivaConProveedor, type ReservaOcto, type SolicitudProveedor } from "./lib/hold-confirmada";
import { operadorDeFuentes } from "@/booking/lib/operado-en-destino"; // REQ-10794
import { tieneVueloInterno } from "./lib/reclamo-vuelo"; // REQ-11553

const env = () => process.env as Record<string, string | undefined>;

export const stripeEnabled = () => isStripeEnabled(env().STRIPE_ENABLED);

function cushion(): number {
  return fxCushionPct(env().STRIPE_FX_CUSHION_PCT); // REQ-11211: misma regla que el precio que ve el cliente
}

function mailer() {
  const e = env();
  const send = (m: { to: string; subject: string; html: string; text: string }) =>
    sendEmail({ apiKey: e.RESEND_API_KEY ?? "", fetch }, { ...m, from: e.EMAIL_FROM ?? "", replyTo: e.EMAIL_REPLY_TO });
  // REQ-11342: todo aviso al equipo (venta, cobro, liberación, cancelación) le llega también al PO por WhatsApp.
  return { send, team: conWhatsAppPO((m: { subject: string; html: string; text: string }) => send({ ...m, to: e.EMAIL_REPLY_TO ?? "info@travelpuzzle.com.mx" }), e) };
}

/**
 * REQ-10794: operador en destino de la solicitud (el tour del proveedor por id; si no, la agencia del viaje). null si no
 * consta o si la lectura falla: el correo sale igual, sin la leyenda.
 */
async function operadorDeSolicitud(tripId: string | null | undefined): Promise<string | null> {
  if (!tripId) return null;
  try {
    const prisma = getPrisma();
    const tour = await prisma.tour.findUnique({ where: { id: tripId }, select: { providerTitle: true } });
    if (tour) return operadorDeFuentes({ tour: tour.providerTitle });
    const trip = await prisma.trip.findUnique({ where: { id: tripId }, select: { agency: { select: { name: true } } } });
    return operadorDeFuentes({ agencia: trip?.agency?.name ?? null });
  } catch (e) {
    console.warn(`[pagos] operador de ${tripId}:`, (e as Error).message);
    return null;
  }
}

async function findRequest(id: string): Promise<PayRequest | null> {
  const r = await getPrisma().tripRequest.findUnique({ where: { id }, select: { id: true, ref: true, tripTitle: true, email: true, firstName: true, language: true, date: true, adults: true, children: true, infants: true, tripId: true } }); // REQ-3523
  if (!r) return null;
  // REQ-11331: las notas de impuestos de la ficha (p. ej. IVA de hotel) van en la confirmación; si la lectura falla, sin ellas.
  const trip = r.tripId ? await getPrisma().trip.findUnique({ where: { id: r.tripId }, select: { importantInfo: true, extras: true } }).catch(() => null) : null; // REQ-11553: extras
  const avisos = taxNotes(trip?.importantInfo);
  const operador = await operadorDeSolicitud(r.tripId); // REQ-10794
  const base: PayRequest = { id: r.id, ref: r.ref, tripTitle: r.tripTitle, email: r.email, firstName: r.firstName, language: r.language, date: r.date, adults: r.adults, children: r.children, infants: r.infants, ...(operador ? { operador } : {}), ...(tieneVueloInterno(trip?.extras) ? { vueloInterno: true } : {}) }; // REQ-11553
  return avisos.length ? { ...base, avisos } : base;
}

const setRequestStatus = (id: string, status: string) => getPrisma().tripRequest.update({ where: { id }, data: { status } });

export function linkDeps(): LinkDeps {
  const e = env();
  const prisma = getPrisma();
  const stripe = createStripeClient({ secretKey: e.STRIPE_SECRET_KEY ?? "", fetch, apiBase: e.STRIPE_API_BASE /* REQ-11532 */ });
  const site = e.SITE_URL ?? "";
  return {
    enabled: stripeEnabled(),
    now: new Date(),
    cushionPct: cushion(),
    siteUrl: site,
    logoUrl: `${site}/brand/logo-tp-oscuro.png`,
    ...(e.WHATSAPP_NUMBER?.trim() ? { whatsapp: e.WHATSAPP_NUMBER.trim() } : {}), // REQ-11178 REQ-11389
    newId: () => `pay_${crypto.randomUUID().replace(/-/g, "")}`,
    findRequest,
    getRates: loadFx,
    listPending: async (requestId) =>
      (await prisma.payment.findMany({ where: { requestId, status: "pending" }, select: { id: true, stripeSessionId: true } })).map((p) => ({ id: p.id, sessionId: p.stripeSessionId })),
    expireSession: (id) => stripe.expireCheckoutSession(id),
    markReplaced: (id) => prisma.payment.update({ where: { id }, data: { status: "replaced" } }),
    createSession: (params) => stripe.createCheckoutSession(params),
    insertPayment: (row) => prisma.payment.create({ data: row }),
    setRequestStatus,
    sendCustomer: mailer().send,
  };
}

export function webhookDeps(): WebhookDeps {
  const e = env();
  const prisma = getPrisma();
  const site = e.SITE_URL ?? "";
  const m = mailer();
  return {
    enabled: stripeEnabled(),
    secret: e.STRIPE_WEBHOOK_SECRET ?? "",
    now: new Date(),
    siteUrl: site,
    logoUrl: `${site}/brand/logo-tp-oscuro.png`,
    ...(e.WHATSAPP_NUMBER?.trim() ? { whatsapp: e.WHATSAPP_NUMBER.trim() } : {}), // REQ-11178 REQ-11389
    verify: verifyStripeSignature,
    // REQ-117: actualización condicional = idempotente aunque Stripe repita el aviso.
    async markPaid(id, data) {
      const { count } = await prisma.payment.updateMany({
        where: { id, status: { not: "paid" } },
        data: { status: "paid", paidAt: data.paidAt, paymentIntent: data.paymentIntent, amountCentavos: data.amountCentavos || undefined },
      });
      if (count === 0) return null;
      const p = await prisma.payment.findUnique({ where: { id }, select: { id: true, requestId: true, kind: true, amountCentavos: true, originalAmount: true, originalCurrency: true /* REQ-11458 */ } });
      return p ? { ...p, kind: p.kind as PaymentKind } : null;
    },
    markExpired: (id) => prisma.payment.updateMany({ where: { id, status: "pending" }, data: { status: "expired" } }),
    // REQ-3482: solo desde «pendiente»: un aviso repetido o tardío nunca baja un pago ya retenido, pagado o liberado.
    async markHeld(id, data) {
      const { count } = await prisma.payment.updateMany({
        where: { id, status: "pending" },
        data: { status: "held", paymentIntent: data.paymentIntent, amountCentavos: data.amountCentavos || undefined },
      });
      if (count === 0) return null;
      const p = await prisma.payment.findUnique({ where: { id }, select: { id: true, requestId: true, kind: true, amountCentavos: true, originalAmount: true, originalCurrency: true /* REQ-11458 */ } });
      return p ? { ...p, kind: p.kind as PaymentKind } : null;
    },
    findRequest,
    setRequestStatus,
    sendCustomer: m.send,
    sendTeam: m.team,
    // REQ-3419: compra directa de Big Bus (solo con BIGBUS_OCTO_ENABLED encendida; si no, no agrega nada).
    ...purchaseHooksFromEnv(),
    // REQ-10566: reserva automática de Tangol tras la retención (solo con TANGOL_RESERVA_AUTO_ENABLED = "true").
    // REQ-11263: y la solicitud de reserva al proveedor sin API (cada proveedor nace con reservaModo 'apagado').
    // Los dos corren; si uno falla, el otro sigue.
    // REQ-11174: Extime por TourCMS (solo con EXTIME_TOURCMS_ENABLED = "true" y el permiso de cobrar del candado).
    ...componerAfterHeld([tangolHeldHookFromEnv(e).afterHeld, extimeHeldHookFromEnv(e).afterHeld, reservaHeldHook(e)]),
    // REQ-11252 (PO, 11-12-2026): cada retención le llega al PO por WhatsApp y correo con los datos para pedirla al proveedor.
    avisoPOHeld: (held) => avisarPORetencion(held, heldPODeps(e)),
    // REQ-11701 (PR 3b): solo si la cuenta aún no tiene cliente de Stripe; un aviso repetido no lo cambia.
    guardarClienteStripe: (userId, customer) => getPrisma().user.updateMany({ where: { id: userId, stripeCustomerId: null }, data: { stripeCustomerId: customer } }),
    // REQ-11701 (dictamen 21-12-2026): autorización del viaje del carrito; solo desde «pendiente» (idempotente).
    autorizoViaje: async (ev) => {
      const [{ registrarAutorizacion }, { htmlDeTexto, secretoViaje }, { urlViaje }, { createCargoRepo }] = await Promise.all([import("@/cart/autorizado"), import("@/cart/cobrar-pieza-deps"), import("@/cart/lib/enlace-viaje"), import("@/cart/cargo-repo")]);
      const p = prisma as unknown as { $queryRawUnsafe<T>(q: string, ...v: unknown[]): Promise<T>; $executeRawUnsafe(q: string, ...v: unknown[]): Promise<number> };
      const sql = { all: <T,>(q: string, ...v: unknown[]) => p.$queryRawUnsafe<T[]>(q, ...v), run: (q: string, ...v: unknown[]) => p.$executeRawUnsafe(q, ...v) };
      const stripe = createStripeClient({ secretKey: e.STRIPE_SECRET_KEY ?? "", fetch, apiBase: e.STRIPE_API_BASE });
      const nueva = await registrarAutorizacion(ev, {
        leer: async (folio) => {
          const r = await prisma.carritoAutorizacion.findUnique({ where: { folio } });
          if (!r) return null;
          const j = JSON.parse(r.lineas) as { lineas: import("@/cart/lib/autorizacion-viaje").LineaAutorizada[]; servicios: Record<string, string> };
          return { folio: r.folio, cartId: r.cartId, customer: r.stripeCustomerId, email: r.email, setupSessionId: r.setupSessionId, estado: r.estado, idioma: r.idioma, textoVersion: r.textoVersion, lineas: j.lineas, servicios: j.servicios, totalMxn: r.totalMxn };
        },
        tarjeta: (si) => stripe.retrieveSetupIntentCard(si),
        marcar: async (folio, t, at, cargos) => {
          const { count } = await prisma.carritoAutorizacion.updateMany({ where: { folio, estado: "pendiente" }, data: { estado: "autorizada", paymentMethod: t.paymentMethod, ultimos4: t.ultimos4, autorizadaAt: at } });
          if (count === 0) return false;
          for (const c of cargos) await prisma.carritoCargo.upsert({ where: { folio_itemId: { folio, itemId: c.itemId } }, create: { folio, itemId: c.itemId, montoMxn: c.montoMxn, ...(c.quitada ? { estado: "quitada" } : {}) }, update: {} });
          return true;
        },
        repetidas: (cartId, folio) => createCargoRepo(sql).vivasDelCarrito(cartId, folio),
        descartar: async (folio, customer) => {
          await prisma.carritoAutorizacion.updateMany({ where: { folio, estado: "pendiente" }, data: { estado: "cerrada" } });
          for (const id of await stripe.listCardIds(customer)) await stripe.detachPaymentMethod(id);
        },
        enviar: (mm) => m.send({ ...mm, html: htmlDeTexto(mm.text) }),
        urlReserva: (folio) => urlViaje(e.NEXT_PUBLIC_SITE_URL ?? e.SITE_URL ?? "https://travelpuzzle.com.mx", secretoViaje(e), folio),
        now: new Date(),
      });
      // REQ-11701: ya autorizado, cada pieza se le pide a su prestador por el flujo de reservas-proveedor (gate B y bandeja).
      // Si falla, la autorización queda firme (Stripe no debe reintentar el aviso) y el PO se entera.
      if (nueva) await reservaPiezasHook(e)(ev.folio).then(async (rs) => {
        const sinPedir = rs.filter((r) => !["enviada", "borrador", "duplicada"].includes(r.resultado));
        if (sinPedir.length) await m.team({ subject: `Viaje ${ev.folio}: hay piezas que no se pidieron solas`, text: `No salieron al prestador: ${sinPedir.map((r) => `${r.ref} (${r.resultado})`).join(", ")}. No se cobró nada. Pídelas a mano o avísale al cliente.`, html: `<p>No salieron al prestador: ${sinPedir.map((r) => `${r.ref} (${r.resultado})`).join(", ")}. No se cobró nada. Pídelas a mano o avísale al cliente.</p>` });
      }).catch((x) => {
        console.error(`[carrito] solicitudes ${ev.folio}:`, (x as Error).message);
        return m.team({ subject: `Viaje ${ev.folio}: no se pidieron sus piezas a los prestadores`, text: `El cliente autorizó su viaje ${ev.folio}, pero falló el paso que pide cada pieza a su prestador (${(x as Error).message.slice(0, 200)}). No se cobró nada. Pídelas a mano o avisa para reintentar.`, html: `<p>El cliente autorizó su viaje ${ev.folio}, pero falló el paso que pide cada pieza a su prestador. No se cobró nada.</p>` }).catch(() => {});
      });
      return nueva;
    },
    // REQ-11701 (condición 4): el cliente pagó el enlace de 24 h; solo cierra un cargo que su banco había rechazado.
    piezaPagada: async (ev) => {
      const [{ piezaDepsDeEntorno }, { enviarComprobante }] = await Promise.all([import("@/cart/cobrar-pieza-deps"), import("@/cart/cobrar-pieza")]);
      const p = prisma as unknown as { $queryRawUnsafe<T>(q: string, ...v: unknown[]): Promise<T>; $executeRawUnsafe(q: string, ...v: unknown[]): Promise<number> };
      const { repo, cobro, avisarEquipo } = await piezaDepsDeEntorno(e, { all: (q, ...v) => p.$queryRawUnsafe(q, ...v), run: (q, ...v) => p.$executeRawUnsafe(q, ...v) });
      const antes = await repo.leer(ev.folio);
      const ok = await repo.pagadaPorEnlace(ev.folio, ev.itemId, ev.paymentIntent, new Date());
      const linea = antes?.lineas.find((l) => l.itemId === ev.itemId);
      if (ok && antes && linea) {
        await enviarComprobante(cobro, antes, linea, antes.cargos[ev.itemId].montoMxn);
        const tarde = antes.cargos[ev.itemId].estado === "no_pagada" ? " OJO: ya se había cancelado por falta de pago; confirma con el prestador que el lugar sigue o reembolsa." : " Confírmale su lugar con el prestador.";
        await avisarEquipo(`Viaje ${ev.folio}: el cliente pagó una pieza por su enlace`, `El cliente pagó con su clic ${antes.servicios[ev.itemId] ?? ev.itemId} (${linea.opera}, ${linea.fecha}) del viaje ${ev.folio}; su banco había rechazado el cargo automático.${tarde}`).catch(() => {});
      }
      return ok;
    },
    plazoRetencion: plazoRetencionDeps(), // REQ-11383
    // REQ-11425 (REQ-10613): solo registran; la actualización condicional los hace idempotentes ante avisos repetidos.
    markRefundedByStripe: (ref) => marcarPorStripe(prisma, ref, "paid", "refunded"),
    markReleasedByStripe: (ref) => marcarPorStripe(prisma, ref, "held", "released"),
  };
}

// REQ-11425
async function marcarPorStripe(prisma: ReturnType<typeof getPrisma>, ref: { paymentId: string | null; paymentIntent: string }, from: string, to: string) {
  const where = ref.paymentId ? { id: ref.paymentId } : { paymentIntent: ref.paymentIntent };
  const p = await prisma.payment.findFirst({ where: { ...where, status: from }, select: { id: true, requestId: true } });
  if (!p) return null;
  const { count } = await prisma.payment.updateMany({ where: { id: p.id, status: from }, data: { status: to } });
  return count > 0 ? p : null;
}

/** REQ-11252: mismos canales que el aviso al PO de proveedores (REQ-11234), sin variable nueva (tope de 128). */
function heldPODeps(e: Record<string, string | undefined>) {
  const m = mailer();
  const site = e.SITE_URL ?? "https://travelpuzzle.com.mx";
  const { po } = leerDestinos(e.RESUMEN_DESTINOS);
  const numeros = e.TARIFAS_AVISO_A ? [e.TARIFAS_AVISO_A] : po;
  const correoPO = (e.PROVEEDORES_AVISO_EMAIL ?? "adrianrodvar@travelpuzzle.com.mx").split(",").map((x) => x.trim()).filter((x) => x.includes("@"))[0] ?? "adrianrodvar@travelpuzzle.com.mx";
  const whatsapp = e.MILA_AVISOS_URL
    ? async (numero: string, texto: string) => {
        const res = await fetch(e.MILA_AVISOS_URL ?? "", { method: "POST", headers: { authorization: `Bearer ${e.MILA_AVISOS_SECRET ?? ""}`, "content-type": "application/json" },
          body: JSON.stringify({ negocio: "travel-puzzle", numero, texto, plantilla: "resumen_proveedores" }) });
        if (!res.ok) throw new Error(`avisos ${res.status}`);
      }
    : undefined;
  return {
    adminUrl: `${site}/admin/solicitudes`,
    async loadRequest(id: string) {
      const r = await getPrisma().tripRequest.findUnique({ where: { id } });
      if (!r) return null;
      const trip = await getPrisma().trip.findUnique({ where: { id: r.tripId }, select: { agency: { select: { name: true, email: true } } } }).catch(() => null);
      return {
        ref: r.ref, tripTitle: r.tripTitle, tripCode: r.tripCode, date: r.date, time: r.time, optionName: r.optionName,
        adults: r.adults, children: r.children, infants: r.infants, childAges: Array.isArray(r.childAges) ? (r.childAges as number[]) : [],
        cliente: `${r.firstName} ${r.lastName}`.trim(), hotel: r.hotel, comments: r.comments,
        proveedor: trip?.agency ? { nombre: trip.agency.name, email: trip.agency.email || null } : null,
        // REQ-11378: lo que ya hizo la solicitud automática (corre antes, en afterHeld) y el buzón de la config. Si falla, el aviso de siempre.
        reserva: await avisoPOReservaDeps()(r.ref).catch((e) => { console.error(`[pagos] aviso al PO, estado de la solicitud ${r.ref}:`, (e as Error).message); return null; }),
      };
    },
    avisar: (asunto: string, texto: string) => avisarAlPO(asunto, texto, { numeros, whatsapp, log: console.log,
      correo: async (a, t) => { await m.send({ to: correoPO, subject: a, text: t, html: `<pre style="font-family:inherit;white-space:pre-wrap">${t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]!))}</pre>` }); } }),
  };
}

export async function listPayments(requestIds: string[]) {
  if (requestIds.length === 0) return [];
  return getPrisma().payment.findMany({
    where: { requestId: { in: requestIds } },
    orderBy: { createdAt: "desc" },
    select: { id: true, requestId: true, kind: true, amountCentavos: true, originalAmount: true, originalCurrency: true, status: true, expiresAt: true, paidAt: true, checkoutUrl: true },
  });
}

/** REQ-3482: retención al solicitar (STRIPE_HOLD_ENABLED). */
export function holdDeps(): HoldDeps {
  const e = env();
  return {
    holdFlag: e.STRIPE_HOLD_ENABLED,
    stripeFlag: e.STRIPE_ENABLED,
    async findByRef(ref) {
      const prisma = getPrisma();
      const r = await prisma.tripRequest.findUnique({ where: { ref }, select: { id: true, kind: true, estimate: true, currency: true, tripId: true } });
      if (!r) return null;
      // REQ-11438: la agencia del viaje, para el candado de publicación (sin viaje: null, propio de Travel Puzzle).
      const t = r.tripId ? await prisma.trip.findUnique({ where: { id: r.tripId }, select: { agencyId: true } }) : null;
      return { id: r.id, kind: r.kind, estimate: r.estimate, currency: r.currency as PayCurrency, agencyId: t?.agencyId ?? null };
    },
    createHold: (input) => createPaymentLink(input, linkDeps()),
  };
}

/** REQ-3483: cobrar o liberar lo retenido (STRIPE_HOLD_ENABLED). */
export function settleDeps(): SettleDeps {
  const e = env();
  const prisma = getPrisma();
  const stripe = createStripeClient({ secretKey: e.STRIPE_SECRET_KEY ?? "", fetch, apiBase: e.STRIPE_API_BASE /* REQ-11532 */ });
  const site = e.SITE_URL ?? "";
  const m = mailer();
  return {
    enabled: isHoldEnabled(e.STRIPE_HOLD_ENABLED) && stripeEnabled(),
    now: new Date(),
    siteUrl: site,
    logoUrl: `${site}/brand/logo-tp-oscuro.png`,
    ...(e.WHATSAPP_NUMBER?.trim() ? { whatsapp: e.WHATSAPP_NUMBER.trim() } : {}), // REQ-11178 REQ-11389
    async findHeld(ref) {
      const row = await prisma.tripRequest.findUnique({ where: { ref }, select: { id: true, ref: true, tripTitle: true, email: true, firstName: true, date: true, adults: true, children: true, infants: true, tripId: true } });
      if (!row) return null;
      const { tripId, ...base } = row;
      // REQ-11553: el viaje trae vuelo interno → liga de AirHelp en el correo del cobro; si la lectura falla, sin ella.
      const vuelo = tripId ? await prisma.trip.findUnique({ where: { id: tripId }, select: { extras: true } }).catch(() => null) : null;
      const r = { ...base, operador: await operadorDeSolicitud(tripId), ...(tieneVueloInterno(vuelo?.extras) ? { vueloInterno: true } : {}) }; // REQ-10794
      const p = await prisma.payment.findFirst({
        where: { requestId: r.id, status: "held" }, orderBy: { createdAt: "desc" },
        select: { id: true, paymentIntent: true, amountCentavos: true, originalAmount: true, originalCurrency: true, kind: true },
      });
      return p ? { request: r, payment: { ...p, kind: p.kind as PaymentKind } } : null;
    },
    capture: (pi, centavos, key) => stripe.capturePaymentIntent(pi, centavos, key),
    cancel: (pi, key) => stripe.cancelPaymentIntent(pi, key),
    // Condicional desde «held»: un reintento nunca cobra ni avisa dos veces.
    async markCaptured(id, data) {
      const { count } = await prisma.payment.updateMany({ where: { id, status: "held" }, data: { status: "paid", paidAt: data.paidAt, amountCentavos: data.amountCentavos } });
      return count > 0;
    },
    async markReleased(id) {
      const { count } = await prisma.payment.updateMany({ where: { id, status: "held" }, data: { status: "released" } });
      return count > 0;
    },
    setRequestStatus,
    sendCustomer: m.send,
    sendTeam: m.team,
    // REQ-11360: alternativas de la misma ciudad y calendario de la misma ficha en «liberamos tu tarjeta».
    alternativas: async (ref) => {
      const [{ alternativasPara }, { alternativasDepsFromEnv }] = await Promise.all([import("@/acompanamiento/alternativas"), import("@/acompanamiento/deps")]);
      return alternativasPara(ref, alternativasDepsFromEnv(e));
    },
    // REQ-11346: al cobrar con OK del PO un caso de Tangol ya confirmado, el cliente recibe el voucher (no el correo genérico).
    async voucherCliente(ref, centavos) {
      const r = await prisma.tripRequest.findUnique({ where: { ref }, select: { id: true, ref: true, kind: true, date: true, optionId: true, optionName: true, adults: true, children: true, infants: true, email: true, phone: true, hotel: true, comments: true, language: true, notes: true, tripTitle: true, firstName: true, time: true } });
      if (!r) return null;
      const reservas = await reservasOcto(r.id);
      const v = voucherCobroPO({ solicitud: { ...r, time: r.time ?? "" }, reservas, centavos,
        marca: { logoUrl: `${site}/brand/logo-tp-oscuro.png`, siteUrl: site, ...(e.WHATSAPP_NUMBER ? { whatsapp: e.WHATSAPP_NUMBER } : {}) } });
      // REQ-11415: con el voucher, el «¡Confirmado!» también por WhatsApp con Mila (apagado en código; nunca lanza).
      const mila = v ? avisoMilaPostcompra(e) : undefined;
      if (mila) {
        const { avisoMilaCobroPO } = await import("@/acompanamiento/lib/aviso-mila");
        const cuerpo = avisoMilaCobroPO({ ...r, tripTitle: r.tripTitle ?? "", firstName: r.firstName ?? "" }, reservas);
        if (cuerpo) await mila(cuerpo);
      }
      return v;
    },
  };
}

/**
 * REQ-3484: barrido de retenciones (aviso del día 5 y liberación al vencer). REQ-11344: no libera si el proveedor ya confirmó.
 * La marca de «aviso enviado» reutiliza la tabla de marcas de correos (refNumber = id del pago, kind = hold_day5):
 * evita una migración; no choca con las reservas de FREETOUR porque los ids de pago son distintos.
 */
export function sweepDeps(): SweepDeps {
  const base = settleDeps();
  const prisma = getPrisma();
  const KIND = "hold_day5";
  return {
    enabled: base.enabled, now: base.now, siteUrl: base.siteUrl, logoUrl: base.logoUrl, ...(base.whatsapp ? { whatsapp: base.whatsapp } : {}), // REQ-11178
    async listHeld() {
      const rows = await prisma.payment.findMany({
        where: { status: "held" }, take: 200, orderBy: { updatedAt: "asc" },
        select: { id: true, paymentIntent: true, amountCentavos: true, kind: true, updatedAt: true, requestId: true },
      });
      const out = [];
      for (const p of rows) {
        const r = await prisma.tripRequest.findUnique({ where: { id: p.requestId }, select: { id: true, ref: true, tripTitle: true, email: true, firstName: true } });
        if (r) out.push({ payment: { id: p.id, paymentIntent: p.paymentIntent, amountCentavos: p.amountCentavos, kind: p.kind as PaymentKind }, request: r, heldAt: p.updatedAt });
      }
      return out;
    },
    async wasNoticed(id) {
      return (await prisma.freetourBookingEmail.findUnique({ where: { refNumber_kind: { refNumber: id, kind: KIND } }, select: { kind: true } })) !== null;
    },
    async markNoticed(id) {
      await prisma.freetourBookingEmail.upsert({ where: { refNumber_kind: { refNumber: id, kind: KIND } }, create: { refNumber: id, kind: KIND }, update: {} });
    },
    cancel: base.cancel, markReleased: base.markReleased, setRequestStatus: base.setRequestStatus,
    sendCustomer: base.sendCustomer, sendTeam: base.sendTeam,
    ...(base.alternativas ? { alternativas: base.alternativas } : {}), // REQ-11360
    // REQ-11344: ¿la reserva ya está viva con el proveedor? Si la consulta falla, el barrido no libera (reintenta).
    confirmadaConProveedor: async (h) => reservaVivaConProveedor(await reservasOcto(h.request.id), await solicitudesProveedor(h.request.ref)),
    // REQ-11344: aviso urgente por el mismo canal que REQ-11252 (WhatsApp y correo del PO), sin variable nueva.
    avisarPO: heldPODeps(env()).avisar,
  };
}

type RawPrisma = { $queryRawUnsafe<T>(q: string, ...v: unknown[]): Promise<T> };

/** REQ-11344: reservas por API (Tangol, Big Bus) de la solicitud. */
async function reservasOcto(requestId: string): Promise<ReservaOcto[]> {
  return (getPrisma() as unknown as RawPrisma).$queryRawUnsafe<ReservaOcto[]>(
    'SELECT "provider", "status", "supplierReference" FROM "OctoBooking" WHERE "requestId" = ?', requestId);
}

/** REQ-11344: solicitudes de reserva al proveedor sin API (migración 0041). Sin la tabla, no hay ninguna. */
async function solicitudesProveedor(ref: string): Promise<SolicitudProveedor[]> {
  try {
    return await (getPrisma() as unknown as RawPrisma).$queryRawUnsafe<SolicitudProveedor[]>(
      'SELECT s."estado" AS "estado", s."confirmacionProveedor" AS "confirmacionProveedor", p."nombre" AS "proveedor" FROM "ReservaSolicitud" s LEFT JOIN "Proveedor" p ON p."id" = s."proveedorId" WHERE s."ref" = ?', ref);
  } catch (e) {
    if (/no such table/i.test((e as Error).message)) return [];
    throw e;
  }
}

/**
 * REQ-11081: prueba automática de cobro en modo de pruebas (firma 2 del PO, 5-12-2026; REQ-10986).
 * Solo la usa `/api/ops/prueba-cobro` (bandera PRUEBA_COBRO_ON + llave PRUEBA_COBRO_TOKEN).
 * Los correos de la solicitud y del pago van al correo del equipo, nunca a un cliente.
 */
export async function pruebaCobroDeps(): Promise<import("./prueba-cobro").PruebaCobroDeps> {
  const e = env();
  const prisma = getPrisma();
  const stripe = createStripeClient({ secretKey: e.STRIPE_SECRET_KEY ?? "", fetch, apiBase: e.STRIPE_API_BASE /* REQ-11532 */ });
  const { submitRequest } = await import("@/trips/requests");
  const { requestDeps } = await import("@/trips/public-load");
  const selReq = { id: true, ref: true, status: true, firstName: true, lastName: true, comments: true } as const;
  const selPay = { id: true, requestId: true, status: true, stripeSessionId: true, paymentIntent: true, checkoutUrl: true, amountCentavos: true } as const;
  return {
    now: new Date(),
    teamEmail: e.EMAIL_REPLY_TO ?? "info@travelpuzzle.com.mx",
    findTripIdByCode: async (code) => (await prisma.trip.findFirst({ where: { code, status: "published" }, select: { id: true } }))?.id ?? null,
    submit: async (input) => submitRequest(input, await requestDeps()),
    findRequestByRef: (ref) => prisma.tripRequest.findUnique({ where: { ref }, select: selReq }),
    findRequestById: (id) => prisma.tripRequest.findUnique({ where: { id }, select: selReq }),
    createLink: (input) => createPaymentLink(input, linkDeps()),
    latestPaymentOfRequest: (requestId) => prisma.payment.findFirst({ where: { requestId }, orderBy: { createdAt: "desc" }, select: selPay }),
    findPayment: (id) => prisma.payment.findUnique({ where: { id }, select: selPay }),
    refund: (pi, key) => stripe.refundPaymentIntent(pi, key),
    // Solo desde «paid»: repetir la llamada no vuelve a marcar.
    markRefunded: async (id) => (await prisma.payment.updateMany({ where: { id, status: "paid" }, data: { status: "refunded" } })).count > 0,
    setRequestStatus,
  };
}
