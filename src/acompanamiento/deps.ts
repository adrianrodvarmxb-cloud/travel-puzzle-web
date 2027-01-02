import { sinCodigoPais } from "@/destinations/lib/ciudad-nombre"; // REQ-12336
import type { DetalleLang } from "./lib/detalle"; // REQ-11539
import { idiomaCompra } from "@/i18n/lib/locales"; // REQ-11537
/**
 * REQ-11356…11362 (frente #1206): dependencias reales del acompañamiento tras la compra con API: D1 (Prisma y la tabla
 * OctoBooking), la ficha única (punto de encuentro, duración, qué llevar), la pasarela de Tangol (solo
 * `GetBookingDetails`, lectura) y Resend. Solo cablea: la lógica vive en `lib/` y en los orquestadores.
 */
import { getD1, getPrisma } from "@/lib/prisma";
import { sendEmail } from "@/notifications/resend";
import { avisarPush } from "@/pwa/push"; // REQ-12520
import { isBookingsEnabled } from "@/booking/lib/flags";
import { calendarFromEnv } from "@/booking/tour-summary";
import { loadTourFicha, tourFichaDeps } from "@/ficha/source-tour";
import { loadTripFicha, tripFichaDeps } from "@/ficha/source";
import type { FichaModel } from "@/ficha/lib/model";
import { pickByPlace } from "@/trips/lib/match";
import { detalleDeFicha, type DetalleTour } from "./lib/detalle";
import { zonaDeDestino } from "./lib/zona";
import { RECORDATORIOS_VIAJE_ON, type ContextoViaje, type TripEmailDeps, type ViajeCandidato } from "./viajes-correos";
import type { VigilanciaDeps } from "./vigilancia";
import { avisoMilaPostcompra } from "./aviso-mila";
import type { AlternativasDeps } from "./alternativas";
import { estadoOcto, PROVEEDOR_BIGBUS, PROVEEDOR_TANGOL, type EstadoOperador } from "./lib/candado-operador";
import { fechaDeOcto } from "./lib/lectores"; // REQ-12533
import type { DetalleRemoto } from "./lib/vigilancia";
import { estadoOperadorCon } from "./estado-operador";
import { consultarEstadoTangol } from "@/tangol/consulta-estado";
import { conWhatsAppPO } from "@/notifications/whatsapp-po";

type Env = Record<string, string | undefined>;

interface D1Exec {
  prepare(sql: string): { bind(...v: unknown[]): { all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>; run(): Promise<unknown> } };
}
const d1 = () => getD1() as unknown as D1Exec;

const site = (e: Env) => (e.SITE_URL ?? "").replace(/\/+$/, "");

function mailer(e: Env) {
  return (m: { to: string; subject: string; html: string; text: string; attachments?: { filename: string; content: string; contentType?: string }[] }) =>
    sendEmail({ apiKey: e.RESEND_API_KEY ?? "", fetch }, { ...m, from: e.EMAIL_FROM ?? "", replyTo: e.EMAIL_REPLY_TO });
}

/** Marcas de correos ya enviados (tabla de marcas de FREETOUR; los folios SOL-/TP- no chocan con sus refNumber). */
function marcas() {
  const prisma = getPrisma();
  return {
    async sentKinds(refs: string[]) {
      if (!refs.length) return new Set<string>();
      const rows = await prisma.freetourBookingEmail.findMany({ where: { refNumber: { in: refs } }, select: { refNumber: true, kind: true } });
      return new Set(rows.map((r) => `${r.refNumber}|${r.kind}`));
    },
    async markSent(refNumber: string, kind: string) {
      await prisma.freetourBookingEmail.upsert({ where: { refNumber_kind: { refNumber, kind } }, create: { refNumber, kind }, update: {} });
    },
  };
}

type Reserva = { requestId: string; provider: string; status: string; supplierReference: string | null; uuid: string };

export async function reservasDe(requestIds: string[]): Promise<Map<string, Reserva>> {
  const out = new Map<string, Reserva>();
  if (!requestIds.length) return out;
  const marks = requestIds.map(() => "?").join(", ");
  const r = await d1()
    .prepare(`SELECT "requestId", "provider", "status", "supplierReference", "uuid" FROM "OctoBooking" WHERE "requestId" IN (${marks}) ORDER BY "createdAt" ASC`)
    .bind(...requestIds)
    .all<Reserva>();
  for (const x of r.results ?? []) out.set(x.requestId, x); // la última gana
  return out;
}

/** REQ-11789: solicitudes bajo pedido confirmadas por el operador, por folio. */
export async function solicitudesConfirmadasDe(refs: string[]): Promise<Map<string, NonNullable<ViajeCandidato["solicitud"]>>> {
  const out = new Map<string, NonNullable<ViajeCandidato["solicitud"]>>();
  // shortcut: D1 admite 100 parámetros; por tandas de 90.
  for (let i = 0; i < refs.length; i += 90) {
    const tanda = refs.slice(i, i + 90);
    const r = await d1()
      .prepare(`SELECT "ref", "proveedorId", "confirmacionProveedor", "detalle" FROM "ReservaSolicitud" WHERE "estado" = 'confirmada' AND "ref" IN (${tanda.map(() => "?").join(", ")}) ORDER BY "createdAt" ASC`)
      .bind(...tanda)
      .all<{ ref: string; proveedorId: string; confirmacionProveedor: string | null; detalle: string }>();
    for (const x of r.results ?? []) {
      let det: { proveedor?: string; zonaHoraria?: string; canceladaPorCliente?: string; emergencia?: { telefono: string } } = {};
      try { det = JSON.parse(x.detalle || "{}"); } catch { /* fila mala: detalle vacío */ }
      if (det.canceladaPorCliente) out.delete(x.ref);
      else out.set(x.ref, { proveedorId: x.proveedorId, proveedor: det.proveedor ?? null, confirmacion: x.confirmacionProveedor, zona: det.zonaHoraria || null, emergencia: det.emergencia });
    }
  }
  return out;
}

/** La ficha del tour o del viaje de la solicitud (Tour por id; si no, Trip por id). */
// REQ-11357
export async function fichaDeSolicitud(tripId: string, lang: DetalleLang /* REQ-11539 */): Promise<FichaModel | null> {
  const prisma = getPrisma();
  const tour = await prisma.tour.findUnique({ where: { id: tripId }, select: { slug: true } }).catch(() => null);
  if (tour?.slug) {
    const { load } = await loadTourFicha(await tourFichaDeps(), tour.slug, lang);
    return load.ok ? load.ficha : null;
  }
  const trip = await prisma.trip.findUnique({ where: { id: tripId }, select: { slug: true } }).catch(() => null);
  if (!trip?.slug) return null;
  const { load } = await loadTripFicha(await tripFichaDeps(), trip.slug, lang);
  return load.ok ? load.ficha : null;
}

/** Detalle y zona del destino para una solicitud (voucher, recordatorio). Nunca lanza. */
// REQ-11357
export async function contextoDeSolicitud(tripId: string, optionId: string | null, lang: DetalleLang /* REQ-11539 */): Promise<ContextoViaje & { detalle: DetalleTour | null }> {
  try {
    const f = await fichaDeSolicitud(tripId, lang);
    if (!f) return { detalle: null, zona: null };
    const detalle = detalleDeFicha(f, optionId, lang);
    return { detalle, zona: zonaDeDestino(detalle.pais, detalle.ciudad), operador: f.operator ?? null };
  } catch (e) {
    console.warn(`[acompañamiento] ficha de ${tripId}:`, (e as Error).message);
    return { detalle: null, zona: null };
  }
}

/**
 * REQ-11418 · REQ-11419: OctoBooking CONFIRMED → CANCELLED cuando el operador ya la canceló (mismo cambio de estado que la
 * cancelación del sitio, REQ-11343). No toca la solicitud ni el dinero. true si cambió.
 */
// REQ-11418
async function marcarOctoCancelada(uuid: string | undefined, provider: string): Promise<boolean> {
  if (!uuid) return false;
  const res = await d1()
    .prepare(`UPDATE "OctoBooking" SET "status" = 'CANCELLED', "updatedAt" = CURRENT_TIMESTAMP WHERE "uuid" = ? AND "provider" = ? AND "status" = 'CONFIRMED'`)
    .bind(uuid, provider)
    .run();
  return Number((res as { meta?: { changes?: number } })?.meta?.changes ?? 0) > 0;
}

/** Aviso interno al PO: correo al equipo y WhatsApp al PO (REQ-11342). */
function avisoPO(e: Env) {
  const send = mailer(e);
  return conWhatsAppPO((x: { subject: string; text: string }) =>
    send({ to: e.EMAIL_REPLY_TO ?? "info@travelpuzzle.com.mx", subject: x.subject, text: x.text, html: `<pre style="font-family:inherit;white-space:pre-wrap">${x.text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>` }), e);
}

/**
 * REQ-11418: estado en vivo con el operador. Tangol: GetBookingDetails con el número OX (solo lectura; por folio Tangol
 * responde «unknown»). Big Bus: GET /bookings/{uuid} de OCTO. Sin cliente configurado → «unknown» (el recordatorio sale).
 */
// REQ-11418
async function estadoOperadorFromEnv(e: Env): Promise<(v: ViajeCandidato) => Promise<EstadoOperador>> {
  const [{ tangolConfig }, { createTangolApi }] = await Promise.all([import("@/tangol/lib/config"), import("@/tangol/api")]);
  const tc = tangolConfig(e);
  const tangol = tc ? createTangolApi({ config: tc, fetch }) : null;
  // REQ-11453 (INC-036, reincidencia): OX solo primero; la lógica vive en `estadoOperadorCon` (con pruebas).
  return estadoOperadorCon({
    tangol,
    octo: async () => (await import("@/octo/deps")).octoApiFromEnv(),
  });
}

const REQ_SELECT = {
  id: true, status: true, ref: true, tripId: true, tripTitle: true, optionId: true, optionName: true, date: true, endDate: true, time: true, hotel: true,
  firstName: true, lastName: true, email: true, language: true, consent: true, phone: true, // REQ-11416
} as const;

// REQ-11356 REQ-11359 REQ-11418
export function tripEmailDepsFromEnv(e: Env = process.env as Env): TripEmailDeps {
  const prisma = getPrisma();
  const m = marcas();
  const optionOf = new Map<string, string | null>();
  let estado: Promise<(v: ViajeCandidato) => Promise<EstadoOperador>> | null = null;
  return {
    estadoOperador: async (v) => (await (estado ??= estadoOperadorFromEnv(e)))(v),
    marcarCancelada: (v) => marcarOctoCancelada(v.reserva?.uuid, v.reserva?.provider ?? ""),
    avisarPO: avisoPO(e),
    adminUrl: `${site(e)}/admin/solicitudes`,
    now: new Date(),
    remindersEnabled: RECORDATORIOS_VIAJE_ON && isBookingsEnabled(e.EMAILS_ENABLED),
    reviewsEnabled: isBookingsEnabled(e.EMAILS_ENABLED) && isBookingsEnabled(e.REVIEW_EMAILS_ENABLED),
    logoUrl: `${site(e)}/brand/logo-tp-oscuro.png`,
    itinerarioUrl: async (ref) => (await import("@/itinerario/lib/enlace-correo")).urlItinerario(ref, e, new Date()), // REQ-12495
    // REQ-11405: las estrellas del correo post-viaje abren la página de reseña del viaje (enlace firmado de 60 días).
    reviewUrls: async (ref) => {
      const { tripReviewDeps } = await import("@/reviews/trip-deps");
      const { signTripReviewLink } = await import("@/reviews/trip");
      const rd = tripReviewDeps();
      if (!rd.secret || !rd.siteUrl) return null;
      return Promise.all([1, 2, 3, 4, 5].map((n) => signTripReviewLink(ref, rd, n)));
    },
    ...(e.WHATSAPP_NUMBER ? { whatsapp: e.WHATSAPP_NUMBER } : {}),
    ...(calendarFromEnv(e) ? { organizerEmail: calendarFromEnv(e)!.organizerEmail } : {}),
    async listCandidates(desde, hasta) {
      const rows = await prisma.tripRequest.findMany({
        where: { status: { in: ["paid", "confirmed"] }, OR: [{ date: { gte: desde, lte: hasta } }, { endDate: { gte: desde, lte: hasta } }] },
        select: REQ_SELECT, take: 200, orderBy: { date: "asc" },
      });
      const res = await reservasDe(rows.map((r) => r.id)).catch(() => new Map<string, Reserva>());
      const sol = await solicitudesConfirmadasDe(rows.map((r) => r.ref)).catch(() => new Map<string, NonNullable<ViajeCandidato["solicitud"]>>()); // REQ-11789
      return rows.map((r): ViajeCandidato => {
        optionOf.set(r.ref, r.optionId);
        const b = res.get(r.id);
        return {
          id: r.id, ref: r.ref, tripId: r.tripId, tripTitle: r.tripTitle, optionName: r.optionName, date: r.date, endDate: r.endDate, time: r.time, hotel: r.hotel,
          firstName: r.firstName, lastName: r.lastName, email: r.email, language: r.language, consent: r.consent, status: r.status, phone: r.phone,
          reserva: b ? { provider: b.provider, status: b.status, supplierReference: b.supplierReference, uuid: b.uuid } : null,
          solicitud: sol.get(r.ref) ?? null,
        };
      });
    },
    contexto: (v) => contextoDeSolicitud(v.tripId, optionOf.get(v.ref) ?? null, idiomaCompra(v.language) /* REQ-11539 */),
    sentKinds: m.sentKinds,
    markSent: m.markSent,
    send: mailer(e),
    push: (email) => avisarPush(email, "recordatorio"), // REQ-12520
    ...(avisoMilaPostcompra(e) ? { avisarMila: avisoMilaPostcompra(e)! } : {}), // REQ-11416 (apagado en código)
  };
}

// REQ-11362
export async function vigilanciaDepsFromEnv(e: Env = process.env as Env): Promise<VigilanciaDeps> {
  const [{ tangolConfig }, { createTangolApi }] = await Promise.all([import("@/tangol/lib/config"), import("@/tangol/api")]);
  const config = tangolConfig(e);
  const api = config ? createTangolApi({ config, fetch }) : null;
  // REQ-12533: un lector por proveedor; solo los que están configurados y encendidos.
  const [{ octoApiFromEnv }, { createTourcmsApi }, { tourcmsConfig }] = await Promise.all([import("@/octo/deps"), import("@/tourcms/api"), import("@/tourcms/lib/config")]);
  const octo = octoApiFromEnv();
  const tc = tourcmsConfig(e);
  const tourcms = tc ? createTourcmsApi({ config: tc, fetch }) : null;
  type Leer = (ref: string, confirmacion: string | null | undefined, uuid?: string) => Promise<DetalleRemoto>;
  const lectores: Record<string, { nombre: string; leer: Leer }> = {
    ...(api && e.TANGOL_RESERVA_AUTO_ENABLED === "true" ? { tangol: { nombre: "Tangol", leer: async (ref, confirmacion) => {
      // REQ-11419 REQ-11453: con el número OX (por folio Tangol responde «unknown» a las reservas reales).
      const d = await consultarEstadoTangol((q) => api.getBookingDetails(q), { ref, ox: confirmacion ?? null });
      return { status: d.status, travelDate: d.travelDate };
    } } } : {}),
    ...(octo ? { [PROVEEDOR_BIGBUS]: { nombre: "Big Bus", leer: async (_ref, _c, uuid) => {
      const b = await octo.getBooking(uuid!);
      return { status: estadoOcto(b.status), travelDate: fechaDeOcto(b) };
    } } } : {}),
    // shortcut: de TourCMS solo se lee la fecha; su estado de cancelación se agrega con una respuesta real de Palisis.
    ...(tourcms ? { "extime-tourcms": { nombre: "Extime", leer: async (_ref, confirmacion) => {
      const fecha = confirmacion ? (await tourcms.showBooking(confirmacion)).fecha : null;
      return { status: fecha ? "confirmed" as const : "unknown" as const, travelDate: fecha };
    } } } : {}),
  };
  const deQuien = new Map<string, { proveedor: string; uuid: string }>();
  const prisma = getPrisma();
  const m = marcas();
  const send = mailer(e);
  return {
    enabled: Object.keys(lectores).length > 0,
    now: new Date(),
    logoUrl: `${site(e)}/brand/logo-tp-oscuro.png`,
    adminUrl: `${site(e)}/admin/solicitudes`,
    ...(e.WHATSAPP_NUMBER ? { whatsapp: e.WHATSAPP_NUMBER } : {}),
    async listConfirmadas() {
      const ids = Object.keys(lectores);
      const r = await d1()
        .prepare(`SELECT "requestId", "supplierReference", "uuid", "provider" FROM "OctoBooking" WHERE "provider" IN (${ids.map(() => "?").join(",")}) AND "status" = 'CONFIRMED' ORDER BY "createdAt" DESC LIMIT 200`)
        .bind(...ids)
        .all<{ requestId: string; supplierReference: string | null; uuid: string; provider: string }>();
      const filas = r.results ?? [];
      if (!filas.length) return [];
      const reqs = await prisma.tripRequest.findMany({ where: { id: { in: filas.map((x) => x.requestId) }, status: "paid" }, select: { id: true, ref: true, date: true, tripTitle: true, firstName: true, email: true, language: true } });
      const fila = new Map(filas.map((x) => [x.requestId, x]));
      for (const q of reqs) deQuien.set(q.ref, { proveedor: fila.get(q.id)!.provider, uuid: fila.get(q.id)!.uuid });
      return reqs.map((q) => ({ proveedor: lectores[fila.get(q.id)!.provider].nombre, ref: q.ref, fecha: q.date, confirmacion: fila.get(q.id)?.supplierReference ?? null, uuid: fila.get(q.id)?.uuid, tourTitle: q.tripTitle, firstName: q.firstName, email: q.email, language: q.language }));
    },
    details: async (ref, confirmacion) => {
      const q = deQuien.get(ref);
      return q ? lectores[q.proveedor].leer(ref, confirmacion, q.uuid) : { status: "unknown", travelDate: null };
    },
    marcarCancelada: (r) => marcarOctoCancelada(r.uuid, deQuien.get(r.ref)?.proveedor ?? PROVEEDOR_TANGOL),
    sentKinds: m.sentKinds,
    markSent: m.markSent,
    avisarPO: (x) => send({ to: e.EMAIL_REPLY_TO ?? "info@travelpuzzle.com.mx", subject: x.subject, text: x.text, html: `<pre style="font-family:inherit;white-space:pre-wrap">${x.text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>` }),
    sendCustomer: async (m) => { await send(m); await avisarPush(m.to, "cambio"); }, // REQ-12520
  };
}

// REQ-11360
export function alternativasDepsFromEnv(e: Env = process.env as Env): AlternativasDeps {
  const prisma = getPrisma();
  return {
    site: site(e),
    solicitud: (ref) => prisma.tripRequest.findUnique({ where: { ref }, select: { tripId: true, language: true } }),
    async tour(id) {
      const t = await prisma.tour.findUnique({ where: { id }, select: { id: true, slug: true, cityId: true, city: { select: { translations: true } }, country: { select: { iso2: true } } } });
      if (!t) return null;
      const tr = (t.city?.translations ?? {}) as Record<string, string>;
      return { id: t.id, slug: t.slug, cityId: t.cityId, cityName: sinCodigoPais(tr.es ?? tr.en ?? "") || null, country: t.country?.iso2 ?? null };
    },
    async trip(id) {
      const t = await prisma.trip.findUnique({ where: { id }, select: { id: true, slug: true, countries: true, cities: true } });
      return t ? { id: t.id, slug: t.slug, countries: (t.countries as string[]) ?? [], cities: (t.cities as string[]) ?? [] } : null;
    },
    async toursDeCiudad(cityId, excluirId) {
      const rows = await prisma.tour.findMany({
        where: { cityId, isActive: true, id: { not: excluirId }, providerId: { not: "freetour" } },
        orderBy: [{ reviewsNumber: "desc" }], take: 6,
        select: { id: true, providerId: true, translations: { select: { language: true, title: true } } },
      });
      return rows.map((r) => ({ titulo: r.translations.find((x) => x.language === "es")?.title ?? r.translations[0]?.title ?? "", url: `/tours/${r.id}`, proveedor: r.providerId }));
    },
    async viajesDe(lugar, lang) {
      const { loadTripCards } = await import("@/trips/public-load");
      const cards = (await loadTripCards(lang)).filter((c) => c.kind !== "transporte");
      return pickByPlace(cards, lugar, 6).map((c) => ({ titulo: c.title, url: c.path, proveedor: null }));
    },
  };
}
