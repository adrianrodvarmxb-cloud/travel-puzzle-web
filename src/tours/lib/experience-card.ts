/**
 * Tarjeta única de experiencia (pedido del PO, 6 nov 2026, 14:24). Puro: arma el modelo que pinta
 * src/components/tours/ExperienceCard.tsx para cualquier proveedor (FREETOUR, Big Bus, Extime, Exotic Escapes…).
 *
 * Estructura fija:
 * - Sobre la foto, arriba izquierda «★ Favorito» (solo con la regla de favorite.ts); arriba derecha la categoría
 *   (formato de la taxonomía). Nada más sobre la foto (FREETOUR C5).
 * - Debajo: ciudad · duración, título, descripción breve opcional.
 * - Línea de precio (PO, 6 nov 2026): de pago «Desde MXN $X» y la moneda del proveedor abajo (REQ-11571: sin «aprox.»); pieza libre, «Free tour» en verde.
 * - Fila inferior: ★ calificación · N reseñas | proveedor real. FREETOUR nunca se nombra.
 *
 * Determinista (INC-001): sin Intl, toLocale*, Date.now ni Math.random; los números se forman con formatCount
 * y los precios llegan ya formateados del servidor.
 */
import { OTROS_FORMATOS_LABEL } from "@/taxonomy/lib/terminos-idiomas";
import { FORMATOS_FILTRO, etiquetaEn, formatoCardLabel, type Etiqueta6, type FormatoFiltro } from "@/taxonomy/lib/filters";
import { formatCount, formatRating } from "@/home/lib/format";
import { isTravelerFavorite } from "./favorite";
import { showsProviderRating, withHiddenRating } from "@/ficha/lib/rating-visibility";
import { durationMinutes as parseDuration } from "./duration";
import { mentionsPlatform } from "@/reviews/lib/platform-mention";
import { plainText } from "./provider-html"; // REQ-11397
import { operatedByLabel } from "@/ficha/lib/operator"; // REQ-11118
import { isNonFreetour } from "./orden-origen"; // REQ-11118

export const CARD_LANGS = ["es", "en", "pt", "de", "fr", "it"] as const;
export type CardLang = (typeof CARD_LANGS)[number];
export const cardLang = (lang: string): CardLang => ((CARD_LANGS as readonly string[]).includes(lang) ? (lang as CardLang) : "en");

/**
 * REQ-522 / REQ-531: la categoría de la tarjeta sale de la misma lib que el filtro «Tipo de experiencia» (T4) y las
 * etiquetas de T5, con su nombre corto `FORMATO_CARD_LABEL` (opción A del PO) de src/taxonomy/lib/filters.ts (es/en del diccionario; pt/de/fr/it
 * por REQ-11426). Aquí solo se agregan los formatos que no son de /tours
 * (viven en /traslados, REQ-261), con el término del diccionario; un test los compara.
 */
// REQ-11426: con pt/fr/it/de; la tabla vive en la taxonomía (una sola fuente).
export const OTHER_FORMAT_LABELS: Record<"traslado" | "transporte" | "alquiler" | "crucero", Etiqueta6> = OTROS_FORMATOS_LABEL;

/**
 * REQ-522: respaldo documentado cuando no hay formato (`por-revisar`, `fuera` o un dato viejo sin formato):
 * «Experiencia», que es el paraguas del menú (REQ-174) y no promete nada que el producto no sea. Nunca «Tour».
 */
export const CATEGORY_FALLBACK: Record<CardLang, string> = { es: "Experiencia", en: "Experience", pt: "Experiência", de: "Erlebnis", fr: "Expérience", it: "Esperienza" };

// REQ-522
export function categoryLabel(formato: string | null | undefined, lang: string): string {
  // REQ-531: en la foto, el nombre corto (FORMATO_CARD_LABEL); el filtro conserva el largo.
  if (formato && (FORMATOS_FILTRO as readonly string[]).includes(formato)) return formatoCardLabel(formato as FormatoFiltro, lang);
  const other = formato ? (OTHER_FORMAT_LABELS as Record<string, Etiqueta6>)[formato] : undefined;
  if (other) return etiquetaEn(other, lang); // REQ-11426
  return CATEGORY_FALLBACK[cardLang(lang)];
}

interface CardCopy { favorite: string; reviews: (n: string) => string; free: string; from: string; days: (n: number) => string; freeCancel: string }
/** REQ-521, REQ-524, REQ-525: textos de la tarjeta en los 6 idiomas. «Free tour» verde igual en todos (como hoy). */
export const CARD_COPY: Record<CardLang, CardCopy> = {
  es: { favorite: "Favorito", reviews: (n) => `${n} reseñas`, free: "Free tour", from: "Desde", days: (n) => `${n} ${n === 1 ? "día" : "días"}`, freeCancel: "Cancelación gratis" },
  en: { favorite: "Favorite", reviews: (n) => `${n} reviews`, free: "Free tour", from: "From", days: (n) => `${n} ${n === 1 ? "day" : "days"}`, freeCancel: "Free cancellation" },
  pt: { favorite: "Favorito", reviews: (n) => `${n} avaliações`, free: "Free tour", from: "A partir de", days: (n) => `${n} ${n === 1 ? "dia" : "dias"}`, freeCancel: "Cancelamento grátis" },
  de: { favorite: "Favorit", reviews: (n) => `${n} Bewertungen`, free: "Free tour", from: "Ab", days: (n) => `${n} ${n === 1 ? "Tag" : "Tage"}`, freeCancel: "Kostenlose Stornierung" },
  fr: { favorite: "Favori", reviews: (n) => `${n} avis`, free: "Free tour", from: "À partir de", days: (n) => `${n} ${n === 1 ? "jour" : "jours"}`, freeCancel: "Annulation gratuite" },
  it: { favorite: "Preferito", reviews: (n) => `${n} recensioni`, free: "Free tour", from: "Da", days: (n) => `${n} ${n === 1 ? "giorno" : "giorni"}`, freeCancel: "Cancellazione gratuita" },
};

// REQ-806: el mismo detector que la línea del operador y las reseñas (REQ-171): también «free tour .com».
const MENTIONS_FREETOUR = { test: (s: string) => mentionsPlatform(s) };

/**
 * REQ-524: nombre del proveedor u operador real del dato. «FREETOUR» / «freetour.com» nunca llega al cliente
 * (regla dura del PO): si el nombre lo menciona o viene vacío, el espacio queda vacío (null), sin inventar.
 */
/** REQ-11188: ¿la tarjeta nombra al operador de un proveedor no FREETOUR? false por decisión del PO (11-12-2026). */
export const CARD_NAMES_OPERATOR = false;

export function cardProvider(name: string | null | undefined): string | null {
  const n = (name ?? "").trim();
  return n && !MENTIONS_FREETOUR.test(n) ? n : null;
}

/** REQ-523: «2 h 30 min», «45 min», «3 días». Sin Intl. Días cuando la duración es de 24 h o más. */
export function cardDuration(d: { minutes?: number | null; days?: number | null; raw?: string | null }, lang: string): string | null {
  const c = CARD_COPY[cardLang(lang)];
  const min = d.minutes ?? parseDuration(d.raw ?? null);
  if (d.days && d.days > 0 && (!min || min >= 1440)) return c.days(d.days);
  if (!min || min <= 0) return null;
  if (min >= 1440) return c.days(Math.round(min / 1440));
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** `sub` (PO 16 dic 2026): línea chica bajo el precio con la moneda del proveedor. */
export interface CardPrice { text: string; free: boolean; sub?: string | null }
export interface PriceParts { main: string; approx: string | null; /** REQ-11904: «con 2 o más personas». */ grupo?: string | null }

/**
 * REQ-525 (PO, 6 nov 2026): línea propia arriba de la fila inferior.
 * - Pieza libre: «Free tour» en verde.
 * - De pago con etiqueta del servidor (tourPriceLabel, D4): «Desde MXN $X» (REQ-11571); sin tipo de cambio, «Desde EUR €Y».
 * - Sin etiqueta: «Desde EUR 99» con el dato crudo (como hoy).
 */
const APPROX_PREFIX = /^(aprox\.|approx\.|ca\.|env\.|circa)\s/i;

export function cardPrice(p: { free: boolean; label?: PriceParts | null; price?: number | null; currency?: string | null }, lang: string): CardPrice | null {
  const base = precioBase(p, lang);
  // REQ-11904: la línea chica dice desde cuántas personas vale ese «Desde».
  const grupo = base && !base.free ? p.label?.grupo : null;
  return base && grupo ? { ...base, sub: [grupo, base.sub].filter(Boolean).join(" · ") } : base;
}

function precioBase(p: { free: boolean; label?: PriceParts | null; price?: number | null; currency?: string | null }, lang: string): CardPrice | null {
  const c = CARD_COPY[cardLang(lang)];
  if (p.free) return { text: c.free, free: true };
  // PO 16 dic 2026: si `approx` es la moneda del proveedor (no «aprox. …»), va abajo en chico y los pesos finales arriba.
  if (p.label?.approx && !APPROX_PREFIX.test(p.label.approx)) return { text: `${c.from} ${p.label.main}`, free: false, sub: p.label.approx };
  if (p.label) return { text: p.label.approx ? `${c.from} ${p.label.approx} · ${p.label.main}` : `${c.from} ${p.label.main}`, free: false };
  if (p.price && p.price > 0 && p.currency) return { text: `${c.from} ${p.currency} ${Number.isInteger(p.price) ? p.price : p.price.toFixed(2)}`, free: false };
  return null;
}

/** Lo que pinta ExperienceCard. Todo son textos ya resueltos; el componente no decide nada. */
export interface ExperienceCardModel {
  key: string;
  href: string;
  title: string;
  image: string | null;
  /** REQ-521: null = no se pinta la insignia. */
  favorite: string | null;
  /** REQ-522 */
  category: string;
  /** REQ-523: «Madrid · 2 h 30 min» (lo que haya). */
  meta: string;
  description: string | null;
  /** REQ-524: null = sin reseñas, no se pinta nada. */
  rating: { value: string; count: string } | null;
  provider: string | null;
  /** REQ-525 */
  price: CardPrice | null;
  /** REQ-11140: «Cancelación gratis» solo si el proveedor trae el plazo; null = no se pinta. */
  freeCancel: string | null;
}

export interface CardInput {
  key: string;
  href: string;
  title: string;
  image: string | null;
  city: string | null;
  duration: string | null;
  description?: string | null;
  formato: string | null | undefined;
  rating: number | string | null | undefined;
  reviews: number | null | undefined;
  /** REQ-10652: proveedor de la fila (Tour.providerId); con él, la nota de Tangol no se pinta. Opcional: sin dato, como hoy. */
  providerId?: string | null;
  /** REQ-10652: la misma regla cuando la fuente no manda el providerId (inicio, REQ-10517) sino la marca de nota oculta. */
  ratingHidden?: boolean;
  provider: string | null;
  /** REQ-11118: el proveedor de la fila no es FREETOUR (viajes, agencias) aunque no venga providerId; sin dato, lo decide providerId. */
  operated?: boolean;
  price: CardPrice | null;
  /** REQ-11140 */
  freeCancel?: boolean;
}

// REQ-520 REQ-521 REQ-522 REQ-523 REQ-524
export function experienceCard(i: CardInput, lang: string): ExperienceCardModel {
  const c = CARD_COPY[cardLang(lang)];
  // REQ-10652 (decisión 18): la nota de un proveedor oculto (Tangol) no llega a la tarjeta.
  const raw = i.rating === undefined ? null : (i.rating as number | string | null);
  const shown = withHiddenRating(i.ratingHidden || !showsProviderRating(i.providerId), raw, i.reviews);
  const reviews = shown.reviews;
  const value = formatRating(shown.rating);
  const favorite = isTravelerFavorite({ rating: shown.rating, reviews });
  return {
    key: i.key,
    href: i.href,
    title: i.title,
    image: i.image && i.image.trim() ? i.image : null,
    favorite: favorite ? c.favorite : null,
    category: categoryLabel(i.formato, lang),
    meta: [i.city?.trim(), i.duration?.trim()].filter(Boolean).join(" · "),
    // REQ-11397: regla para todas las fuentes (inicio, destinos, viajes): la tarjeta nunca muestra etiquetas HTML del proveedor.
    description: plainText(i.description),
    rating: value && reviews > 0 ? { value, count: c.reviews(formatCount(reviews, cardLang(lang))) } : null,
    // REQ-11188 (reemplaza a REQ-11118 en la tarjeta): proveedor no FREETOUR → la tarjeta no nombra al operador (va en la
    // ficha, REQ-11189); FREETOUR como siempre. Reversible con CARD_NAMES_OPERATOR.
    provider: (i.operated ?? isNonFreetour({ providerId: i.providerId })) ? (CARD_NAMES_OPERATOR ? operatedByLabel(i.provider, lang) : null) : cardProvider(i.provider),
    price: i.price,
    freeCancel: i.freeCancel ? c.freeCancel : null, // REQ-11140
  };
}
