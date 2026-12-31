/**
 * REQ-10777 · Ola 6: adaptador de Tangol → modelo común de la ficha (plan §2, «fila de Tour → modelo (puro)»).
 * Entrada: la fila de `Tour` con sus columnas prácticas (0031/0032), la traducción del idioma pedido, ciudad y país,
 * más lo que ya deciden otras piezas puras y llega por parámetro (DIP): el bloque de taxonomía y la vista del mapa.
 * Reglas firmadas que aplica: nota oculta (decisión 18), operador discreto (38), una sola cancelación (34),
 * dificultad 1–5 (12), marca blanca (REQ-10540: sin teléfonos ni correos), nada inventado (dato ausente → null/[]).
 */
import { horaSalida } from "@/tangol/lib/hora"; // REQ-12392
import { cupoDelGrupo } from "@/tangol/lib/por-grupo";
import { idiomasSegunIncluye, sinGuiaEnEspanol, tituloCorregido } from "../lib/promesas"; // REQ-11969, REQ-11970
import { descripcionPropiaHtml } from "../lib/descripciones-propias"; // REQ-11744
import type { FichaLang, FichaModel, FichaOption } from "../lib/model";
import { optionsWithRecords, type TourOptionRecord } from "../lib/option-records";
import { normalizeProviderTitle } from "../lib/title-normalize";
import { effortLine } from "../lib/effort-line";
import type { TaxonomyBlock } from "@/taxonomy/lib/block";
import type { FichaMapView } from "@/map/lib/city-pin";
import { publicRating } from "../lib/rating-visibility";
import { operatorLine } from "../lib/operator";
import { singleCancellation } from "../lib/cancellation";
import { plazoTangol, politicaTangol } from "@/tangol/lib/cancelacion-respaldo"; // REQ-11835
import { fichaCancellation } from "./trip"; // REQ-11835
import { transferAddonFromOptions } from "../lib/addons";
import { isTravelerFavorite } from "@/tours/lib/favorite";
import { edadesConLimite, edadPermitida } from "../lib/edad-permitida"; // REQ-11775
import { dificultadDesdeTexto } from "@/taxonomy/lib/difficulty";
import { htmlToLines, htmlToText, sanitizeHtml } from "../lib/text";
import { multilineText } from "../lib/meeting-groups";
import { parseSeasonMonths, seasonLabel } from "../lib/season-label";
import { visaPorPaises } from "@/ficha/lib/visa-pais";

/** REQ-10598 (decisión del PO, 16-12-2026, opción B): la temporada solo sale si el tour opera unos meses; 12 meses → null (sin «Todo el año»). */
const soloTemporada = (raw: unknown, lang: Parameters<typeof seasonLabel>[1]): string | null => {
  const m = parseSeasonMonths(raw);
  return m.length === 12 ? null : seasonLabel(m, lang);
};

export const TANGOL = "tangol";
/**
 * REQ-11173: entradas a partidos de Tangol (proveedor propio, `src/tangol/lib/partidos.ts`). Misma plantilla, pero se
 * apartan con un asesor: la reserva en línea de Tangol sigue con el error 07 (G4) y el canal nunca es «tangol-api».
 */
export const TANGOL_PARTIDOS = "tangol-partidos";

export interface TangolRow {
  id: string; externalId: number | string; providerId: string; slug: string | null; providerTitle: string | null;
  priceValue: number | string | null; priceCurrency: string | null; durationMinutes: number | null; titleImageURL: string | null;
  rating: number | string | null; reviewsNumber: number | null;
  meetingPoint: { title?: string | null; coordinates?: string | null } | null;
  includes: unknown; images: unknown; guideLanguages: unknown; excludes: unknown;
  cancellationPolicy: string | null; availabilityRules: unknown;
  whatToBring: string | null; physicalRequirements: string | null; difficulty: string | null; providerNotes: string | null;
  childAgeFrom: number | null; childAgeTo: number | null;
  /** REQ-10646: edades de bebé (InfFrom–InfTo); opcionales, sin ellas el paso de reserva no pinta rango. */
  infantAgeFrom?: number | null; infantAgeTo?: number | null;
  /** REQ-11434: meses del año en que opera (1–12, columna `seasonMonths` de la 0047); opcional, sin ellos no hay temporada. */
  seasonMonths?: readonly number[] | null;
}

export interface TangolInput {
  row: TangolRow;
  translation: { title: string; brief: string | null; description: string | null };
  /** REQ-11775: descripción y notas en español, de donde se lee la edad permitida en cualquier idioma. */
  textosEs?: (string | null)[];
  city: { slug: string; name: string };
  country: { code: string; name: string };
  lang: FichaLang;
  taxonomy: TaxonomyBlock;
  map: FichaMapView | null;
  /** REQ-10944 (ola 12, PR 2): filas de `TourOption` con tarifa pública y traslado; opcional, sin ellas las opciones van como hoy. */
  optionRecords?: readonly TourOptionRecord[];
}

const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => htmlToText(String(x ?? ""))).filter(Boolean) : []);
const num = (v: unknown): number | null => { const n = typeof v === "string" ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : null; };

interface Rule { code?: unknown; startTime?: unknown; hoursBooking?: unknown; hoursCancelation?: unknown }
const rules = (v: unknown): Rule[] => (v && typeof v === "object" && Array.isArray((v as { options?: unknown }).options) ? ((v as { options: Rule[] }).options) : []);

const TRASLADO = /traslad|transfer|transporte|transportation|pick-?up|recogida/i;
const SIN_TRASLADO: Record<string, string> = { es: "no incluido en las opciones sin traslado", en: "not included in options without transfer", pt: "não incluído nas opções sem traslado", fr: "non inclus dans les options sans transfert", de: "nicht bei Optionen ohne Transfer", it: "non incluso nelle opzioni senza trasferimento" };

// REQ-11925: si alguna opción va sin traslado y otra no, «Incluye» lo aclara; Tangol deja sin marcar (null) la opción que sí lo trae.
function inclusiones(lines: string[], options: readonly FichaOption[], lang: string): string[] {
  const mixto = options.some((o) => o.transferIncluded === false) && options.some((o) => o.transferIncluded !== false);
  return mixto ? lines.map((l) => (TRASLADO.test(l) ? `${l.replace(/[.\s]+$/, "")} (${SIN_TRASLADO[lang] ?? SIN_TRASLADO.en})` : l)) : lines;
}

// REQ-10777
export function tangolToFicha(i: TangolInput): FichaModel {
  const r = i.row;
  const { rating, reviews } = publicRating(r.providerId, num(r.rating), r.reviewsNumber ?? 0);
  const opts = rules(r.availabilityRules);
  const title = normalizeProviderTitle(htmlToText(i.translation.title)); // REQ-10995 (pedido de ficha D1)
  const sinPrecio: FichaOption[] = opts
    .filter((o) => typeof o.code === "string" || typeof o.code === "number")
    .map((o) => ({ o, hora: typeof o.startTime === "string" ? horaSalida(o.startTime) : null }))
    .map(({ o, hora }) => ({ id: String(o.code), name: hora ? `${title} · ${hora}` : title, price: null, transferIncluded: null, startTime: hora }));
  // REQ-10944: precio público y traslado de cada opción desde `TourOption`; sin filas, igual que antes.
  const options: FichaOption[] = i.optionRecords?.length ? optionsWithRecords(sinPrecio, i.optionRecords, title) : sinPrecio;
  const starts = [...new Set(options.map((o) => o.startTime).filter((s): s is string => !!s))].sort(); // REQ-11065: «HH:MM» en orden
  const lead = opts.map((o) => num(o.hoursBooking)).filter((n): n is number => n !== null && n > 0);
  const dif = dificultadDesdeTexto(r.difficulty ?? r.physicalRequirements);
  const price = num(r.priceValue);
  const partido = (r.providerId ?? "").trim().toLowerCase() === TANGOL_PARTIDOS; // REQ-11173
  const cupo = cupoDelGrupo(Number(r.externalId)); // REQ-12334
  // REQ-12348: en un tour por grupo cada opción se cobra una vez («en total»: el PO dijo que «por grupo» no se entiende); el cupo solo se dice en la del precio verificado.
  const opciones = cupo ? options.map((o) => (o.price ? { ...o, price: { ...o.price, ...(o.price.amount === price ? { per: "group" as const, upTo: cupo } : { per: "total" as const }) } } : o)) : options;
  // REQ-11835: la nota del proveedor y las 24 h del acuerdo cuentan junto con las horas de la API; vale lo más estricto. Los partidos tienen su propia regla.
  const nota = partido ? null : politicaTangol(Number(r.externalId));
  const plazo = singleCancellation({ structuredHours: opts.map((o) => (partido ? num(o.hoursCancelation) : plazoTangol(Number(r.externalId), num(o.hoursCancelation)))), text: r.cancellationPolicy });
  const segunNota = nota && fichaCancellation(nota, i.lang);
  const cancel = segunNota ? { ...segunNota, hours: segunNota.hours === null ? null : plazo.hours ?? segunNota.hours } : plazo;
  const includes = strs(r.includes);
  const languages = idiomasSegunIncluye(strs(r.guideLanguages).map((l) => l.toLowerCase()), includes); // REQ-11969
  const meetingTitle = htmlToText(r.meetingPoint?.title) || null;
  const gallery = strs(r.images).filter((u) => /^https?:\/\//.test(u));
  const inf = r.infantAgeFrom != null && r.infantAgeTo != null && r.infantAgeTo >= r.infantAgeFrom ? { infantFrom: r.infantAgeFrom, infantTo: r.infantAgeTo } : {}; // REQ-10646
  const allowedAge = edadPermitida([r.physicalRequirements, r.difficulty, r.providerNotes, ...(i.textosEs ?? [])]); // REQ-11775
  const ages = edadesConLimite(r.childAgeFrom !== null && r.childAgeTo !== null && r.childAgeTo >= r.childAgeFrom && r.childAgeTo <= 18 /* REQ-11836: Tangol manda 99 cuando el tour no tiene tarifa de niño */ ? { childFrom: r.childAgeFrom, childTo: r.childAgeTo, ...inf } : null, allowedAge);

  return {
    id: r.id, provider: partido ? TANGOL_PARTIDOS : TANGOL, externalRef: String(r.externalId), code: null, slug: r.slug, lang: i.lang, section: "experiencias",
    providerId: r.providerId ?? TANGOL, // REQ-10889
    country: i.country, city: i.city,
    gallery: (gallery.length ? gallery : r.titleImageURL ? [r.titleImageURL] : []).map((url) => ({ url, alt: null })),
    title: tituloCorregido(r.slug, i.lang, title), // REQ-10995 (pedido de ficha D1), REQ-11970
    rating: rating === null && reviews === 0 ? null : { value: rating, count: reviews, favorite: isTravelerFavorite({ rating, reviews }) },
    taxonomy: sinGuiaEnEspanol(i.taxonomy, languages), // REQ-11969
    facts: {
      durationMinutes: r.durationMinutes && r.durationMinutes > 0 ? r.durationMinutes : null,
      schedule: starts.length ? starts.join(" · ") : null,
      languages,
      season: soloTemporada(r.seasonMonths, i.lang), // REQ-11434 + REQ-10598: «De julio a septiembre»…; todo el año o sin meses, null
      difficulty: dif?.nivel ?? null,
      ages,
      ...(allowedAge ? { allowedAge } : {}), // REQ-11775
    },
    brief: htmlToText(i.translation.brief) || null,
    highlights: [],
    descriptionHtml: descripcionPropiaHtml(TANGOL, String(r.externalId), i.lang) ?? sanitizeHtml(i.translation.description), // REQ-11744
    itinerary: [],
    includes: inclusiones(includes, options, i.lang),
    excludes: strs(r.excludes),
    meeting: i.map?.kind === "exact" ? { kind: "exact", lat: i.map.lat, lng: i.map.lng, title: meetingTitle }
      : i.map?.kind === "zone" ? { kind: "zone", lat: i.map.lat, lng: i.map.lng, radiusM: i.map.radiusM, title: meetingTitle }
      : { kind: "none", title: meetingTitle },
    meetingText: multilineText(r.meetingPoint?.title), // REQ-11071 (pedido de ficha C3)
    price: price !== null && price > 0 && r.priceCurrency ? { amount: price, currency: r.priceCurrency, per: cupo ? "group" : "person", ...(cupo ? { upTo: cupo } : {}) } : null, // REQ-12334
    options: opciones.length > 1 ? opciones : [],
    // REQ-10881 (ola 12): el traslado como adicional, solo cuando las opciones traen precio y dato de traslado (REQ-10944: desde `TourOption`).
    addons: [transferAddonFromOptions(opciones, i.lang)].filter((a): a is NonNullable<typeof a> => a !== null),
    whatToBring: htmlToLines(r.whatToBring),
    visa: visaPorPaises([i.country.code], i.lang), // REQ-11473: requisitos por país (pasaporte mexicano), con fuente
    requirements: effortLine(htmlToLines(r.physicalRequirements), i.lang), // REQ-10996 (pedido de ficha D4)
    cancellation: cancel.hours === null && !cancel.text ? null : cancel,
    notes: htmlToLines(r.providerNotes),
    operator: operatorLine(r.providerId, r.providerTitle),
    // REQ-11173: el partido lo confirma un asesor (sin cobro en línea); el tour sigue como solicitud que cobra Travel Puzzle.
    booking: partido
      ? { mode: "advisor", chargedBy: "none", leadHours: lead.length ? Math.max(...lead) : null }
      : { mode: "request", chargedBy: "travelpuzzle", leadHours: lead.length ? Math.max(...lead) : null },
  };
}
