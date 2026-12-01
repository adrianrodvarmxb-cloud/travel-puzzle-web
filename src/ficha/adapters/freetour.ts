/**
 * REQ-10778 · Ola 6: adaptador de FREETOUR → modelo común (plan §2). Mismas entradas que Tangol (DIP: taxonomía y
 * mapa por parámetro). Reglas firmadas y de cumplimiento (skill cumplimiento-freetour):
 * - decisión 10: taxonomía con tipo y dos atributos (lo decide el bloque que llega); «En breve» oculto (REQ-570);
 * - el operador sigue visible como hoy hasta la revisión de cumplimiento (C4: título real y nombre del proveedor);
 * - free tour: sin precio (propina al guía), cancelación gratis hasta el inicio (D3); de pago: gratis hasta 24 h antes;
 * - cobra FREETOUR (D5), nunca Travel Puzzle; reserva por calendario (eventos en vivo, E2);
 * - texto del proveedor sin reescribir (C2): la descripción se sanea, no se edita.
 * REQ-10924 (paridad con la plantilla vieja, REQ-10911): «No incluye» (bloque 10), «Qué llevar», requisitos y
 * dificultad (bloque 13 y datos clave) y la política de cancelación del proveedor (bloque 14, una sola política,
 * REQ-10655) salen de las columnas 0031/0032 de la fila cuando las trae; sin dato, el bloque no sale. Los textos del
 * proveedor pasan por la marca blanca (REQ-10540: sin teléfonos, correos ni enlaces), como en la plantilla vieja.
 */
import type { FichaLang, FichaModel } from "../lib/model";
import type { TaxonomyBlock } from "@/taxonomy/lib/block";
import type { FichaMapView } from "@/map/lib/city-pin";
import { publicRating } from "../lib/rating-visibility";
import { underTitleOperator } from "../lib/operator";
import { isTravelerFavorite } from "@/tours/lib/favorite";
import { htmlToLines, htmlToText, sanitizeHtml } from "../lib/text";
import { singleCancellation } from "../lib/cancellation";
import { dificultadDesdeTexto } from "@/taxonomy/lib/difficulty";
import { whiteLabelList, whiteLabelText } from "@/tours/lib/practical-info";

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
  /** REQ-10924: columnas 0031/0032 (`PRACTICAL_COLUMNS`); por SQL llegan como texto JSON, por Prisma ya convertidas. */
  excludes?: unknown;
  cancellationPolicy?: string | null;
  whatToBring?: string | null;
  physicalRequirements?: string | null;
  difficulty?: string | null;
}

export interface FreetourInput {
  row: FreetourRow;
  translation: { title: string; brief: string | null; description: string | null };
  city: { slug: string; name: string };
  country: { code: string; name: string };
  lang: FichaLang;
  taxonomy: TaxonomyBlock;
  map: FichaMapView | null;
}

/** Una columna JSON leída por SQL llega como texto; texto que no es JSON, tal cual (REQ-10924). */
const json = (v: unknown): unknown => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return v; } };
/** Renglones del proveedor con marca blanca (REQ-10540): se cae la frase con teléfono, correo o enlace. */
// REQ-10924
const providerLines = (html: string | null | undefined): string[] => htmlToLines(whiteLabelText(htmlToLines(html).join("\n")));
const num = (v: unknown): number | null => { const n = typeof v === "string" ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : null; };
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => htmlToText(String(x ?? ""))).filter(Boolean) : []);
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
  // REQ-10924: tour de pago: entre las 24 h de D3 y el plazo del texto del proveedor, el más estricto (REQ-10655).
  const paidCancel = singleCancellation({ structuredHours: [FREETOUR_PAID_CANCEL_HOURS], text: whiteLabelText(r.cancellationPolicy) });
  const dif = dificultadDesdeTexto(r.difficulty ?? r.physicalRequirements); // REQ-10924

  return {
    id: r.id, provider: FREETOUR, externalRef: String(r.externalId), code: null, slug: r.slug, lang: i.lang, section: "experiencias",
    country: i.country, city: i.city,
    gallery: (gallery.length ? gallery : r.titleImageURL ? [r.titleImageURL] : []).map((url) => ({ url, alt: null })),
    title: htmlToText(i.translation.title),
    rating: rating === null && reviews === 0 ? null : { value: rating, count: reviews, favorite: isTravelerFavorite({ rating, reviews }) },
    taxonomy: i.taxonomy,
    facts: { durationMinutes: r.durationMinutes && r.durationMinutes > 0 ? r.durationMinutes : null, schedule: null, languages: strs(r.guideLanguages).map((l) => l.toLowerCase()), season: null, difficulty: dif?.nivel ?? null, ages: null },
    brief: null, // REQ-570: «En breve» oculto en FREETOUR
    highlights: [],
    descriptionHtml,
    itinerary: [],
    includes: strs(r.includes),
    excludes: whiteLabelList(strs(json(r.excludes))), // REQ-10924
    meeting: i.map?.kind === "exact" ? { kind: "exact", lat: i.map.lat, lng: i.map.lng, title: meetingTitle }
      : i.map?.kind === "zone" ? { kind: "zone", lat: i.map.lat, lng: i.map.lng, radiusM: i.map.radiusM, title: meetingTitle }
      : { kind: "none", title: meetingTitle },
    price: free ? null : { amount: price, currency: r.priceCurrency || "EUR", per: "person" },
    options: [],
    whatToBring: providerLines(r.whatToBring), // REQ-10924
    requirements: providerLines(r.physicalRequirements), // REQ-10924
    cancellation: free ? freeTourCancellation(i.lang) : paidCancel, // REQ-10923, REQ-10924
    notes: providerLines(r.providerNotes), // REQ-10924 (marca blanca)
    operator: underTitleOperator(providerId, r.providerTitle),
    booking: { mode: "calendar", chargedBy: free ? "none" : "provider", leadHours: null },
  };
}
