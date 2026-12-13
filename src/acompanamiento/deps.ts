/**
 * REQ-11356…11362 (frente #1206): dependencias reales del acompañamiento tras la compra con API: D1 (Prisma y la tabla
 * OctoBooking), la ficha única (punto de encuentro, duración, qué llevar), la pasarela de Tangol (solo
 * `GetBookingDetails`, lectura) y Resend. Solo cablea: la lógica vive en `lib/` y en los orquestadores.
 */
import { getD1, getPrisma } from "@/lib/prisma";
import { sendEmail } from "@/notifications/resend";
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

type Env = Record<string, string | undefined>;

interface D1Exec {
  prepare(sql: string): { bind(...v: unknown[]): { all<T = Record<string, unknown>>(): Promise<{ results?: T[] }> } };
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

type Reserva = { requestId: string; provider: string; status: string; supplierReference: string | null };

async function reservasDe(requestIds: string[]): Promise<Map<string, Reserva>> {
  const out = new Map<string, Reserva>();
  if (!requestIds.length) return out;
  const marks = requestIds.map(() => "?").join(", ");
  const r = await d1()
    .prepare(`SELECT "requestId", "provider", "status", "supplierReference" FROM "OctoBooking" WHERE "requestId" IN (${marks}) ORDER BY "createdAt" ASC`)
    .bind(...requestIds)
    .all<Reserva>();
  for (const x of r.results ?? []) out.set(x.requestId, x); // la última gana
  return out;
}

/** La ficha del tour o del viaje de la solicitud (Tour por id; si no, Trip por id). */
// REQ-11357
export async function fichaDeSolicitud(tripId: string, lang: "es" | "en"): Promise<FichaModel | null> {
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
export async function contextoDeSolicitud(tripId: string, optionId: string | null, lang: "es" | "en"): Promise<ContextoViaje & { detalle: DetalleTour | null }> {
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

const REQ_SELECT = {
  id: true, ref: true, tripId: true, tripTitle: true, optionId: true, optionName: true, date: true, endDate: true, time: true, hotel: true,
  firstName: true, lastName: true, email: true, language: true, consent: true, phone: true, // REQ-11416
} as const;

// REQ-11356 REQ-11359
export function tripEmailDepsFromEnv(e: Env = process.env as Env): TripEmailDeps {
  const prisma = getPrisma();
  const m = marcas();
  const optionOf = new Map<string, string | null>();
  return {
    now: new Date(),
    remindersEnabled: RECORDATORIOS_VIAJE_ON && isBookingsEnabled(e.EMAILS_ENABLED),
    reviewsEnabled: isBookingsEnabled(e.EMAILS_ENABLED) && isBookingsEnabled(e.REVIEW_EMAILS_ENABLED),
    logoUrl: `${site(e)}/brand/logo-tp-oscuro.png`,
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
      return rows.map((r): ViajeCandidato => {
        optionOf.set(r.ref, r.optionId);
        const b = res.get(r.id);
        return {
          id: r.id, ref: r.ref, tripId: r.tripId, tripTitle: r.tripTitle, optionName: r.optionName, date: r.date, endDate: r.endDate, time: r.time, hotel: r.hotel,
          firstName: r.firstName, lastName: r.lastName, email: r.email, language: r.language, consent: r.consent, phone: r.phone,
          reserva: b ? { provider: b.provider, status: b.status, supplierReference: b.supplierReference } : null,
        };
      });
    },
    contexto: (v) => contextoDeSolicitud(v.tripId, optionOf.get(v.ref) ?? null, v.language === "en" ? "en" : "es"),
    sentKinds: m.sentKinds,
    markSent: m.markSent,
    send: mailer(e),
    ...(avisoMilaPostcompra(e) ? { avisarMila: avisoMilaPostcompra(e)! } : {}), // REQ-11416 (apagado en código)
  };
}

// REQ-11362
export async function vigilanciaDepsFromEnv(e: Env = process.env as Env): Promise<VigilanciaDeps> {
  const [{ tangolConfig }, { createTangolApi }] = await Promise.all([import("@/tangol/lib/config"), import("@/tangol/api")]);
  const config = tangolConfig(e);
  const api = config ? createTangolApi({ config, fetch }) : null;
  const prisma = getPrisma();
  const m = marcas();
  const send = mailer(e);
  return {
    enabled: api !== null && e.TANGOL_RESERVA_AUTO_ENABLED === "true",
    now: new Date(),
    logoUrl: `${site(e)}/brand/logo-tp-oscuro.png`,
    adminUrl: `${site(e)}/admin/solicitudes`,
    ...(e.WHATSAPP_NUMBER ? { whatsapp: e.WHATSAPP_NUMBER } : {}),
    async listConfirmadas() {
      const r = await d1()
        .prepare(`SELECT "requestId", "supplierReference" FROM "OctoBooking" WHERE "provider" = 'tangol' AND "status" = 'CONFIRMED' ORDER BY "createdAt" DESC LIMIT 200`)
        .bind()
        .all<{ requestId: string; supplierReference: string | null }>();
      const filas = r.results ?? [];
      if (!filas.length) return [];
      const reqs = await prisma.tripRequest.findMany({ where: { id: { in: filas.map((x) => x.requestId) }, status: "paid" }, select: { id: true, ref: true, date: true, tripTitle: true, firstName: true, email: true, language: true } });
      const conf = new Map(filas.map((x) => [x.requestId, x.supplierReference]));
      return reqs.map((q) => ({ ref: q.ref, fecha: q.date, confirmacion: conf.get(q.id) ?? null, tourTitle: q.tripTitle, firstName: q.firstName, email: q.email, language: q.language }));
    },
    details: async (ref) => {
      const d = await api!.getBookingDetails({ bookingReference: ref });
      return { status: d.status, travelDate: d.travelDate };
    },
    sentKinds: m.sentKinds,
    markSent: m.markSent,
    avisarPO: (x) => send({ to: e.EMAIL_REPLY_TO ?? "info@travelpuzzle.com.mx", subject: x.subject, text: x.text, html: `<pre style="font-family:inherit;white-space:pre-wrap">${x.text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>` }),
    sendCustomer: send,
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
      return { id: t.id, slug: t.slug, cityId: t.cityId, cityName: tr.es ?? tr.en ?? null, country: t.country?.iso2 ?? null };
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
