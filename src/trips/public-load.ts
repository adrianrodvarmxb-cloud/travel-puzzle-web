/**
 * Viajes publicados para el sitio: tarjetas (/tours, home) y ficha (/viajes/...).
 * Usa traducciones (respaldo en español) y tipo de cambio de Banxico con caché diaria.
 */
import { cache } from "react";
import { displayTitle } from "@/ficha/lib/title-normalize";
import { getPrisma } from "@/lib/prisma";
import { withRetry } from "@/tours/lib/d1-load";
import { corregirViaje } from "@/ficha/lib/correccion-agencia"; // REQ-12401
import { createTripBySlugLoader, loadPublishedTripBySlug } from "./lib/trip-by-slug";
import { createTripRepo, toTrip } from "./repository";
import { PUBLISHED_ROWS_PAGE, readAllPages, rowsToTrips } from "./lib/published-pages"; // REQ-11454
import { localized, type Translations } from "./lib/translation";
import { tripPath } from "./lib/public";
import { cardPlaces } from "./lib/geo";
import { priceDisplay, type FxRates } from "./lib/money";
import { imageUrl } from "./lib/image";
import { priceInEur } from "@/tours/lib/price-filter";
import { getFxRates } from "./fx";
import type { StoredTrip } from "./manage";
import { firstPoint, type LatLng } from "@/map/lib/coords";
import { anyVisible, isKindVisible, visibilityFromEnv } from "./lib/visibility";
import { cached, cacheKey, POLICY } from "@/cache/edge";
import { pairById } from "./lib/cards";
import { ownTripDepartures } from "@/departures/sources/own-trips";
import { summarize, HORIZON_DAYS } from "@/departures/lib/summary";
import { policySummary, politicaConRespaldo } from "./lib/cancel-policy";
import { ownTripGroup } from "@/tours/lib/extra-filters";
import { isDayTripTrip } from "@/home/lib/experience-format";
import { tripFormat } from "@/tours/lib/card-format";
import { tripCardSourcesMemo } from "./card-sources-cache"; // REQ-11454
import { esHopOn } from "./lib/equivalentes"; // REQ-11674

import { sinPrecioVencido } from "./lib/compra-vencida"; // REQ-11963

export const isOwnToursEnabled = (v: string | undefined) => v === "true";
/** Interruptores leídos del entorno (viajes propios y transporte por separado). */
export const siteVisibility = () => visibilityFromEnv(process.env as Record<string, string | undefined>);
/** ¿Hay algo propio visible? (solicitud y página de gracias). */
export const anyTripsVisible = () => anyVisible(siteVisibility());

const FX_KEY = "https://travelpuzzle.com.mx/__fx/banxico";
/** Caché de un día en el Cache API del Worker (en local no hay; se consulta directo). */
function fxCache() {
  const c = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  return {
    async get() { const r = await c?.match(FX_KEY); return r ? ((await r.json()) as FxRates) : null; },
    async put(rates: FxRates) { await c?.put(FX_KEY, new Response(JSON.stringify(rates), { headers: { "Cache-Control": "max-age=43200" } })); },
  };
}

export function loadFx(): Promise<FxRates | null> {
  return getFxRates({ token: process.env.BANXICO_TOKEN ?? "", fetch, cache: fxCache(), base: process.env.BANXICO_API_BASE });
}

export interface TripCard {
  id: string; path: string; code: string; kind: StoredTrip["kind"]; title: string; summary: string;
  image: string | null; countries: string[];
  /** REQ-004: países ya traducidos en el servidor (el navegador no usa Intl; INC-001). */
  places: string;
  /** Ciudades tal como se capturaron (venta cruzada por lugar, REQ-005). */
  cities: string[]; durationDays: number | null; price: ReturnType<typeof priceDisplay>;
  /** REQ-046: precio "Desde" en su moneda original, para el filtro de precio de /tours. */
  priceFrom: number | null;
  /** REQ-1255: precio desde, en EUR (para el rango de precio de /tours). */
  priceFromEur?: number | null;
  /** REQ-049..056: datos para los filtros estilo Civitatis (mismo modelo que Freetour). */
  languages: string[]; dates: string[]; group: string; freeCancel: boolean; private: boolean;
  hotelPickup: boolean; createdAt: number; durationMinutes: number | null;
  /** REQ-148: agencia dueña del viaje (null = Travel Puzzle), para el interruptor por proveedor del agente. */
  agencyId?: string | null;
  /** T4 y REQ-522: formato de la taxonomía (filtro de /tours y categoría de la tarjeta). */
  formato?: string;
  /** REQ-453: excursión de un día (regla mínima REQ-451 con el título en es y en), para el carrusel del home. */
  dayTrip?: boolean;
  /** REQ-524: nombre de la agencia (Big Bus, Extime, Exotic Escapes…); sin agencia, «Travel Puzzle» (REQ-148). */
  provider?: string | null;
  /** REQ-3527: moneda del precio «Desde» (`priceFrom`), para el pin del mapa de /tours. */
  currency?: string;
  /** REQ-11674: bus hop-on hop-off (título o resumen en español); lo usa la venta cruzada para no ofrecer el equivalente. */
  hopOn?: boolean;
  /** REQ-3526: primer punto de encuentro con coordenadas válidas (mapa de /tours); null si el viaje no tiene. */
  mapPoint?: LatLng | null;
}

/** REQ-524: viaje sin agencia = de Travel Puzzle (REQ-148). */
export const OWN_PROVIDER = "Travel Puzzle";

// REQ-1344 (INC-008): todos los publicados, por páginas con cursor (REQ-11454: de 500) (antes un tope fijo de 200 dejaba fuera 69 de 269).
async function publishedRows() {
  const prisma = getPrisma();
  return readAllPages((cursor, size) => prisma.trip.findMany({
    where: { status: "published" }, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], take: size,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { agency: { select: { name: true } } }, // REQ-524
  }), PUBLISHED_ROWS_PAGE); // REQ-11454
}

export function toCard(guardado: StoredTrip & { translations?: unknown; createdAt?: Date | string; agencyName?: string | null }, lang: string, fx: FxRates | null, now: Date = new Date()): TripCard {
  // REQ-12401: la tarjeta de un viaje de agencia sale con los mismos textos corregidos que su ficha.
  const c = (guardado as { agencyId?: string | null }).agencyId ? corregirViaje({ trip: guardado, translations: (guardado.translations ?? {}) as Translations }) : null;
  const t = c?.trip ?? guardado;
  const tr = (c?.translations ?? guardado.translations ?? {}) as Translations;
  const today = now.toISOString().slice(0, 10);
  const titles = [t.titleEs, localized(tr, "en", "title", t.titleEs)];
  const dayTrip = isDayTripTrip({ kind: t.kind, durationDays: t.durationDays, titles });
  const dep = summarize(ownTripDepartures({ languages: t.languages ?? [], availability: { weekdays: t.availability?.weekdays ?? [], closedDates: t.availability?.closedDates ?? [] }, minNoticeHours: t.minNoticeHours ?? 0 }, today, HORIZON_DAYS), today);
  return {
    id: t.id, path: tripPath(t), code: t.code, kind: t.kind,
    title: displayTitle((t as { agencyId?: string | null }).agencyId ?? "propios", localized(tr, lang, "title", t.titleEs), lang), // REQ-11084
    summary: localized(tr, lang, "summary", t.summaryEs),
    image: t.images[0] ? imageUrl(t.images[0].key) : null, countries: t.countries, places: cardPlaces(t.countries, lang), cities: t.cities, durationDays: t.durationDays,
    price: priceDisplay(t.priceFrom, t.currency, fx, lang), priceFrom: t.priceFrom, priceFromEur: priceInEur(t.priceFrom, t.currency, fx),
    languages: dep.languages, dates: dep.dates, group: ownTripGroup(t.kind, t.category),
    freeCancel: policySummary(politicaConRespaldo(t.cancellation, { tripId: t.id, agencyId: (t as { agencyId?: string | null }).agencyId ?? null })).kind === "free", /* REQ-11465 */ private: t.options.some((o) => o.mode === "private"),
    hotelPickup: !!t.hotelPickup, createdAt: t.createdAt ? new Date(t.createdAt).getTime() : 0,
    durationMinutes: t.durationDays ? t.durationDays * 1440 : null,
    agencyId: (t as { agencyId?: string | null }).agencyId ?? null, // REQ-148
    dayTrip, // REQ-453
    hopOn: esHopOn([t.titleEs, t.summaryEs]), // REQ-11674
    mapPoint: firstPoint(t.meetingPoints), // REQ-3526
    currency: t.currency, // REQ-3527
    provider: (t as { agencyId?: string | null }).agencyId ? (t.agencyName?.trim() || null) : OWN_PROVIDER, // REQ-524
    // T4 y REQ-522: formato de la taxonomía (clasificador oficial, mapeo «propios»); lo usan el filtro ?formato= de /tours
    // y la categoría de la tarjeta. Un viaje que REQ-451 ya pone en «Excursiones de un día» es excursión, no «Tour».
    formato: tripFormat({ id: t.id, kind: t.kind, priceFrom: t.priceFrom, durationDays: t.durationDays, titles: [t.titleEs, t.titleEn || titles[1]], dayTrip, resumen: t.summaryEs ?? "" }), /* REQ-10756: id para el formato firmado */ // REQ-535: el resumen dice si sale de la ciudad
  };
}

/** REQ-11454: viaje publicado listo para armar su tarjeta en cualquier idioma (sin Date: viaja por la caché como JSON). */
export type CardSource = StoredTrip & { translations?: unknown; createdAt?: string; agencyName?: string | null };
type Visibility = ReturnType<typeof siteVisibility>;
/** REQ-11454: memo de las filas sin idioma (llave por interruptores). */
export type CardSourcesMemo = (vis: Visibility, load: () => Promise<CardSource[]>) => Promise<CardSource[]>;
type PublishedRow = Awaited<ReturnType<typeof publishedRows>>[number];

/**
 * REQ-11454: lee D1 una sola vez para todos los idiomas. Antes cada idioma repetía Trip completo + Agency.
 * Un error de D1 no se guarda en el memo (el `cached` no guarda rechazos) y `loadTripCards` lo sigue atrapando.
 */
export async function loadCardSources(vis: Visibility, memo: CardSourcesMemo, read: () => Promise<PublishedRow[]> = publishedRows): Promise<CardSource[]> {
  return memo(vis, async () => {
    const rows = (await read()).filter((r) => isKindVisible(r.kind, vis));
    // REQ-1344: el viaje se arma de la fila ya leída (antes 1 + N consultas); un registro malo se descarta y se registra.
    const trips = rowsToTrips(rows, (r) => toTrip(r), (id, m) => console.error(`[viajes] viaje ${id} descartado:`, m));
    // REQ-268: cada viaje con su fila por id (antes, por posición: un null corría las traducciones).
    return pairById(rows, trips as (StoredTrip | null)[]).map(({ row, trip }) => ({
      ...trip, translations: row.translations, createdAt: new Date(row.createdAt).toISOString(), agencyName: row.agency?.name ?? null,
    }));
  });
}

/** Tarjetas de todos los viajes publicados (pocos: se filtran en el cliente). */
export async function loadTripCards(lang: string): Promise<TripCard[]> {
  const vis = siteVisibility();
  if (!anyVisible(vis)) return [];
  try {
    // REQ-047 (INC-004): con decenas de viajes, armar las tarjetas son ~N+2 consultas a D1 por visita a / y /tours.
    // Se cachean como el catálogo (REQ-032): una carga por ventana, compartida entre visitas; si falla, se sirve la última copia.
    // T4: v5 = las tarjetas llevan formato (la copia v4 de producción no lo trae). REQ-524: v6 = también el proveedor.
    // REQ-268: con la caché fría no hay copia anterior que servir; si D1 está saturada (N+2 consultas), se reintenta
    // con espera (como el catálogo, REQ-029) en vez de pintar /tours y el inicio sin viajes propios.
    return await cached(cacheKey("tripCards", { lang, own: String(vis.own), transport: String(vis.transport), v: "13" /* REQ-12401 textos de agencia corregidos; REQ-11211 precio final en pesos con el colchón; REQ-3526 las tarjetas llevan mapPoint (la copia v10 no lo trae); REQ-1344 todos los publicados (sin tope de 200); REQ-1250 Tour / Visita guiada / Caminata; REQ-524 con proveedor; REQ-535/540…545 formato con el criterio del PO */ }), POLICY.toursList, () => withRetry(async () => {
      // REQ-11454: las filas se leen una vez para los 6 idiomas; aquí solo se arma la tarjeta en el idioma pedido.
      const [sources, fx] = await Promise.all([loadCardSources(vis, tripCardSourcesMemo), loadFx()]);
      return sources.map((s) => toCard(sinPrecioVencido(s), lang, fx)); // REQ-11963
    }));
  } catch (error) {
    console.error("[viajes] no se cargaron las tarjetas:", (error as Error).message);
    return [];
  }
}

/**
 * REQ-306: núcleo de la ficha con reintento ante D1 saturada y caché compartida corta (mismo patrón que el
 * árbol de destinos). La llave lleva los interruptores para que apagar un tipo no sirva una copia vieja.
 */
const tripBySlug = createTripBySlugLoader({
  load: (slug) => {
    const prisma = getPrisma();
    const repo = createTripRepo(prisma);
    return loadPublishedTripBySlug(slug, {
      vis: siteVisibility(),
      isKindVisible,
      findRowBySlug: (s) => prisma.trip.findUnique({ where: { slug: s } }),
      findTripById: (id) => repo.findById(id),
      findAgencyName: async (id) => (await prisma.agency.findUnique({ where: { id }, select: { name: true } }))?.name ?? null,
    });
  },
  key: (slug) => { const vis = siteVisibility(); return cacheKey("tripBySlug", { slug, own: String(vis.own), transport: String(vis.transport), v: "1" }); },
  cache: (key, load) => cached(key, POLICY.ownTrip, load),
  retry: (fn) => withRetry(fn),
});

/**
 * Ficha: solo publicados y con el interruptor encendido.
 * REQ-306: `cache` de React = una sola carga por petición, compartida entre generateMetadata y la página.
 */
export const loadTripBySlug = cache(async (slug: string) => {
  const vis = siteVisibility();
  if (!anyVisible(vis)) return null;
  const data = await tripBySlug(slug);
  if (!data) return null;
  const c = corregirViaje(data); // REQ-12401: ficha, meta y JSON-LD leen el texto corregido
  return { ...c, trip: sinPrecioVencido(c.trip), fx: await loadFx() }; // REQ-11963
});


/** Dependencias reales de las solicitudes (D1 + Resend). */
export async function requestDeps(): Promise<import("./requests").RequestDeps> {
  const { sendEmail } = await import("@/notifications/resend");
  const prisma = getPrisma();
  const repo = createTripRepo(prisma);
  const env = process.env as Record<string, string | undefined>;
  const send = (m: { to: string; subject: string; html: string; text: string }) =>
    sendEmail({ apiKey: env.RESEND_API_KEY ?? "", fetch }, { ...m, from: env.EMAIL_FROM ?? "", replyTo: env.EMAIL_REPLY_TO });
  return {
    now: new Date(),
    random: () => crypto.randomUUID().replace(/-/g, ""),
    siteUrl: env.SITE_URL ?? "",
    whatsapp: env.WHATSAPP_NUMBER,
    fx: loadFx, // REQ-11458
    async findTrip(id) {
      const t = await repo.findById(id);
      return t && t.status === "published" && isKindVisible(t.kind, siteVisibility()) ? { ...sinPrecioVencido(t), path: tripPath(t) } : null; // REQ-11963
    },
    async save(row) { await prisma.tripRequest.create({ data: row as unknown as import("@prisma/client").Prisma.TripRequestUncheckedCreateInput }); },
    sendCustomer: send,
    sendTeam: (m) => send({ ...m, to: env.EMAIL_REPLY_TO ?? "info@travelpuzzle.com.mx" }),
  };
}
