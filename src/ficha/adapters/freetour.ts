/**
 * REQ-10778 · Ola 6: adaptador de FREETOUR → modelo común (plan §2). Mismas entradas que Tangol (DIP: taxonomía y
 * mapa por parámetro). Reglas firmadas y de cumplimiento (skill cumplimiento-freetour):
 * - decisión 10: taxonomía con tipo y dos atributos (lo decide el bloque que llega); «En breve» del resumen del proveedor (REQ-11197; antes oculto, REQ-570);
 * - el operador sigue visible como hoy hasta la revisión de cumplimiento (C4: título real y nombre del proveedor);
 * - free tour: sin precio (propina al guía), cancelación gratis hasta el inicio (D3); de pago: gratis hasta 24 h antes;
 * - cobra FREETOUR (D5), nunca Travel Puzzle; reserva por calendario (eventos en vivo, E2);
 * - texto del proveedor sin reescribir (C2): la descripción se sanea, no se edita;
 * - REQ-10924 (paridad con la plantilla vieja, REQ-10911): «No incluye», qué llevar, requisitos y la política del
 *   proveedor salen de las columnas 0031/0032 de la fila cuando las trae; sin dato, el bloque no sale;
 * - REQ-10921: un free tour lleva la guía de propina de la plantilla vieja (`tours/lib/tip-guide.ts`: cómo funciona,
 *   sugerido del destino y consejos), sin precio y sin nombrar a FREETOUR; un tour de pago no la lleva;
 * - REQ-10974: esos textos pasan por la marca blanca (REQ-10540: la frase con teléfono, correo o enlace se cae, como en
 *   la plantilla vieja) y la dificultad de la fila llega como nivel 1–5 a los datos clave (como en Tangol);
 * - REQ-10925 (paridad): los horarios de salida de `availabilityRules.options[].startTime` van a los datos clave como
 *   «Hora de salida» (REQ-10898), con la misma lectura que la plantilla vieja (`departureTimes`, REQ-10538); sin dato, null.
 */
import { edadPermitida } from "../lib/edad-permitida"; // REQ-11836
import { descripcionPropiaHtml } from "../lib/descripciones-propias"; // REQ-11744
import type { FichaLang, FichaModel } from "../lib/model";
import { tituloSinGratuito } from "@/tours/lib/titulo-free-tour";
import type { TaxonomyBlock } from "@/taxonomy/lib/block";
import type { FichaMapView } from "@/map/lib/city-pin";
import { publicRating } from "../lib/rating-visibility";
import { underTitleOperator } from "../lib/operator";
import { isTravelerFavorite } from "@/tours/lib/favorite";
import { htmlToLines, htmlToText, sanitizeHtml } from "../lib/text";
import { hoursFromPolicyText, singleCancellation } from "../lib/cancellation";
import { dificultadDesdeTexto } from "@/taxonomy/lib/difficulty";
import { departureTimes, whiteLabelList, whiteLabelText } from "@/tours/lib/practical-info";
import { notaEntradas } from "../lib/promesas"; // REQ-11974
import { tipGuide } from "@/tours/lib/tip-guide";
import { visaPorPaises } from "@/ficha/lib/visa-pais";

export const FREETOUR = "freetour";
/** D3: tours de pago, gratis con reembolso hasta 24 h antes. */
export const FREETOUR_PAID_CANCEL_HOURS = 24;

/**
 * REQ-10923 (paridad con la plantilla vieja, REQ-10911): un free tour se cancela gratis hasta el inicio (D3, términos §11).
 * Sin plazo en horas no hay resumen, así que va como texto por idioma fijo (INC-001); nunca vacío ni «none».
 */
export const FREETOUR_FREE_CANCEL_TEXT: Record<FichaLang, string> = {
  es: "Cancelación gratis hasta el inicio del tour.",
  en: "Free cancellation until the tour starts.",
  pt: "Cancelamento grátis até o início do tour.",
  fr: "Annulation gratuite jusqu'au début du tour.",
  de: "Kostenlose Stornierung bis zum Beginn der Tour.",
  it: "Cancellazione gratuita fino all'inizio del tour.",
};

/** Cancelación de un free tour: gratis hasta el inicio, en el idioma de la ficha. */
// REQ-10923
export function freeTourCancellation(lang: FichaLang): { hours: null; text: string } {
  return { hours: null, text: FREETOUR_FREE_CANCEL_TEXT[lang] ?? FREETOUR_FREE_CANCEL_TEXT.es };
}

export interface FreetourRow {
  id: string; externalId: number | string; providerId: string | null; slug: string | null; providerTitle: string | null;
  priceValue: number | string | null; priceCurrency: string | null; durationMinutes: number | null; titleImageURL: string | null;
  rating: number | string | null; reviewsNumber: number | null;
  meetingPoint: { title?: string | null; coordinates?: string | null } | null;
  includes: unknown; images: unknown; guideLanguages: unknown;
  providerNotes?: string | null;
  /**
   * REQ-10924: columnas 0031/0032 que la plantilla vieja ya muestra (`tours/lib/practical-info.ts`) y la nueva no
   * llevaba: «No incluye» (bloque 10), qué llevar y requisitos («Antes de ir», bloque 13) y la política del proveedor
   * (bloque 14). Llegan por SQL como texto (el JSON, en texto) o ya convertidas; sin dato, el bloque no sale.
   */
  excludes?: unknown;
  whatToBring?: string | null;
  physicalRequirements?: string | null;
  cancellationPolicy?: string | null;
  /** REQ-10974: dificultad en texto del proveedor (columna 0032), como la lee Tangol. */
  difficulty?: string | null;
  /** REQ-10925: reglas de disponibilidad de FREETOUR (`options[].startTime`), como JSON o como texto JSON por SQL. */
  availabilityRules?: unknown;
}

export interface FreetourInput {
  row: FreetourRow;
  translation: { title: string; brief: string | null; description: string | null };
  city: { slug: string; name: string };
  country: { code: string; name: string };
  lang: FichaLang;
  taxonomy: TaxonomyBlock;
  map: FichaMapView | null;
  /** REQ-11836: textos del proveedor en español, de donde se lee la edad permitida en todos los idiomas. */
  textosEs?: (string | null)[];
}

const num = (v: unknown): number | null => { const n = typeof v === "string" ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : null; };
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => htmlToText(String(x ?? ""))).filter(Boolean) : []);
/** REQ-10924: una lista JSON leída por SQL llega como texto; por Prisma, ya como arreglo. Texto que no es JSON, nada. */
const list = (v: unknown): string[] => {
  if (typeof v !== "string") return whiteLabelList(strs(v)); // REQ-10974
  try { return whiteLabelList(strs(JSON.parse(v))); } catch { return []; }
};
/** Renglones del proveedor con marca blanca (REQ-10540): se cae la frase con teléfono, correo o enlace. */
// REQ-10974
const providerLines = (html: string | null | undefined): string[] => htmlToLines(whiteLabelText(htmlToLines(html).join("\n")));

/**
 * REQ-10924 · Bloque 14 de un tour de pago: el plazo D3 (24 h) y, si el texto del proveedor dice un plazo mayor, el más
 * estricto (REQ-10655, igual que la plantilla vieja); si el texto no dice plazo, se conserva como texto del proveedor.
 */
// REQ-10924
export function paidTourCancellation(policy: string | null | undefined): { hours: number; text: string | null } {
  const text = whiteLabelText(htmlToText(policy)) || null; // REQ-10974: marca blanca
  const una = singleCancellation({ structuredHours: [FREETOUR_PAID_CANCEL_HOURS], text });
  return { hours: una.hours ?? FREETOUR_PAID_CANCEL_HOURS, text: hoursFromPolicyText(text) === null ? text : null };
}
/** REQ-10925: horarios de salida distintos y ordenados (HH:MM), con la lectura de la plantilla vieja; texto que no es JSON, nada. */
// REQ-10925
export function freetourSchedule(rules: unknown): string | null {
  let r = rules;
  if (typeof r === "string") { try { r = JSON.parse(r); } catch { return null; } }
  const times = departureTimes(r);
  return times.length ? times.join(" · ") : null;
}
/** `images` de FREETOUR viene como [{ id, URL }] (y a veces como lista de URL). */
const imageUrls = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : (x as { URL?: unknown })?.URL)).filter((u): u is string => typeof u === "string" && /^https?:\/\//.test(u)) : [];
/** La descripción de FREETOUR es texto plano con saltos de línea: cada bloque va en su párrafo, sin reescribir nada. */
const plainToHtml = (t: string | null): string | null => {
  const paras = (t ?? "").split(/\r?\n\s*\r?\n/).map((p) => htmlToText(p)).filter(Boolean);
  return paras.length ? paras.map((p) => `<p>${p}</p>`).join("") : null;
};

// REQ-10778
export function freetourToFicha(i: FreetourInput): FichaModel {
  const r = i.row;
  const providerId = r.providerId ?? FREETOUR;
  const { rating, reviews } = publicRating(providerId, num(r.rating), r.reviewsNumber ?? 0);
  const price = num(r.priceValue) ?? 0;
  const free = price <= 0;
  const gallery = imageUrls(r.images);
  const meetingTitle = htmlToText(r.meetingPoint?.title) || null;
  const descriptionHtml = /<[a-z][\s\S]*>/i.test(i.translation.description ?? "") ? sanitizeHtml(i.translation.description) : plainToHtml(i.translation.description);
  const dif = dificultadDesdeTexto(r.difficulty ?? r.physicalRequirements); // REQ-10974
  const allowedAge = edadPermitida(i.textosEs ?? []); // REQ-11836

  return {
    id: r.id, provider: FREETOUR, externalRef: String(r.externalId), code: null, slug: r.slug, lang: i.lang, section: "experiencias",
    country: i.country, city: i.city,
    gallery: (gallery.length ? gallery : r.titleImageURL ? [r.titleImageURL] : []).map((url) => ({ url, alt: null })),
    title: tituloSinGratuito(htmlToText(i.translation.title)), // REQ-11573
    rating: rating === null && reviews === 0 ? null : { value: rating, count: reviews, favorite: isTravelerFavorite({ rating, reviews }) },
    taxonomy: i.taxonomy,
    facts: { durationMinutes: r.durationMinutes && r.durationMinutes > 0 ? r.durationMinutes : null, schedule: freetourSchedule(r.availabilityRules) /* REQ-10925 */, languages: strs(r.guideLanguages).map((l) => l.toLowerCase()), season: null, difficulty: dif?.nivel ?? null, ages: null, ...(allowedAge ? { allowedAge } : {}) },
    brief: htmlToText(i.translation.brief) || null, // REQ-11197: con el permiso de FREETOUR, «En breve» como Tangol (antes oculto, REQ-570)
    highlights: [],
    descriptionHtml: descripcionPropiaHtml(FREETOUR, String(r.externalId), i.lang) ?? descriptionHtml, // REQ-11744
    itinerary: [],
    includes: strs(r.includes),
    excludes: list(r.excludes), // REQ-10924
    meeting: i.map?.kind === "exact" ? { kind: "exact", lat: i.map.lat, lng: i.map.lng, title: meetingTitle }
      : i.map?.kind === "zone" ? { kind: "zone", lat: i.map.lat, lng: i.map.lng, radiusM: i.map.radiusM, title: meetingTitle }
      : { kind: "none", title: meetingTitle },
    price: free ? null : { amount: price, currency: r.priceCurrency || "EUR", per: "person" },
    options: [],
    whatToBring: providerLines(r.whatToBring), // REQ-10924, REQ-10974
    visa: visaPorPaises([i.country.code], i.lang), // REQ-11473: requisitos por país (pasaporte mexicano), con fuente
    requirements: providerLines(r.physicalRequirements), // REQ-10924, REQ-10974
    cancellation: free ? freeTourCancellation(i.lang) : paidTourCancellation(r.cancellationPolicy), // REQ-10923, REQ-10924
    notes: [...providerLines(r.providerNotes) /* REQ-10974 */, ...[free ? null : notaEntradas(strs(r.includes), i.lang)].filter((n): n is string => n !== null) /* REQ-11974 */],
    tipGuide: free ? tipGuide(i.country.code, i.lang) : null, // REQ-10921
    operator: underTitleOperator(providerId, r.providerTitle),
    booking: { mode: "calendar", chargedBy: free ? "none" : "provider", leadHours: null },
  };
}
