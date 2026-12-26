/**
 * REQ-10804 y REQ-10848 · Ficha única, ola 7, bloque 21 «Garantías y pie» (plan §3; decisión 49, REQ-10626: «Cada
 * experiencia muestra garantías específicas si las tiene y siempre dirige a términos y condiciones, donde cada proveedor
 * tiene su apartado con sus especificaciones»). Puro: sin I/O, sin banderas y sin reloj.
 *
 * Textos: los 4 de §L del dictamen del abogado (19-11-2026, punto 20), literales; free tour y excursión, los del
 * paquete del 17-11 (`claude/paquetes-revisores-2026-11-17.md`, bloque B), que ya no prometen ningún «100 %».
 * La versión en español es la vinculante (§J): salen en español en todos los idiomas hasta que el abogado firme sus
 * traducciones (ola 14), igual que la leyenda §K del bloque 16.
 *
 * Qué garantía sale (solo lo que el sistema sostiene hoy):
 * - Circuito o viaje de agencia (viajes propios en «experiencias», o tipo «circuito» cobrado por Travel Puzzle): §L circuito.
 * - Boletos y entradas cobrados por Travel Puzzle: §L boletos.
 * - Cualquier otra experiencia con precio cobrada por Travel Puzzle: §L tour con costo; si además es excursión de un día
 *   o visita guiada, también el texto de excursión del 17-11.
 * - Free tour (FREETOUR sin precio): el del 17-11, solo con `freetourGuarantees` (lo decide quien llama tras la revisión
 *   de cumplimiento de FREETOUR, REQ-10765); hasta entonces, solo el enlace a T&C.
 * - Lo que cobra un tercero (FREETOUR de pago, afiliados) o un traslado: sin garantía específica; nunca «te
 *   reembolsamos lo pagado a Travel Puzzle» si no se pagó a Travel Puzzle. El §L de afiliado va en la tarjeta de
 *   Kiwitaxi del bloque 19 (`cross-sell-view.ts`).
 * - REQ-10889: con `providerGuarantees`, los viajes de agencia muestran solo las garantías de su proveedor (REQ-10888).
 * - Siempre: enlace a /terminos. El ancla del apartado de cada proveedor se pasa cuando exista (REQ-3345); sin ella,
 *   el enlace va a la página completa.
 */
import { verPolitica } from "@/proveedores/lib/cancelacion-respaldo"; // REQ-11965
import { OPERATOR_AT_END, bookedWithAndOperatedLabel, soldAndOperatedLabel } from "./operator"; // REQ-11189 REQ-11209
import { LEGAL_PATHS } from "@/legal/lib/labels";
import { NO_SHOW_G } from "@/legal/lib/no-show";
import { TRIP_PROVIDER } from "../adapters/trip";
import { FREETOUR_PROVIDER } from "./blocks";
import type { FichaLang, FichaModel } from "./model";
import { providerGuaranteesFor, type ProviderGuarantee } from "./provider-guarantees";
import { credencialesView } from "@/legal/lib/credenciales-vista"; // REQ-11308: sin el texto de /terminos
import { avisoJ, textoLegalEn, type AvisoJView } from "./textos-idiomas"; // REQ-11427

const textoEn = (text: string, lang: string) => { const t = textoLegalEn(text, lang); return { text: t.text, lang: t.lang }; };

/** §L del dictamen (19-11-2026, punto 20), literal. No se edita sin la firma del abogado. */
// REQ-10804
export const GUARANTEE_L = {
  // REQ-11458 (PO 17-12-2026, «ponlo como lo hacen referentes»): pesos finales como GetYourGuide y Viator; el abogado lo
  // revisa después (pendiente en su paquete). Texto literal anterior del §L en `LEGACY_TOUR_CON_COSTO`.
  // REQ-11822 (dictamen de Consulta Legal 22-12-2026): el plazo lo da cada ficha (hay de 7 y de 63 días); antes decía
  // «Cancelación gratuita hasta 24/48 h antes según lo indicado en la ficha.»
  tourConCosto: "Precio final en pesos a la vista, sin cargos ocultos: es el mismo monto que se cobra, con su equivalente en la moneda del operador. Cancelación según el plazo y las condiciones que ves en esta ficha antes de pagar. Si el operador cancela la actividad, te reembolsamos el 100 % de lo pagado a Travel Puzzle.",
  boletos: "Tu boleto llega por correo electrónico con código de acceso. Si el operador no puede emitirlo por falta de disponibilidad, te reembolsamos el 100 % de lo pagado a Travel Puzzle.",
  // REQ-10991 (pedido-garantias-sin-adhesion, PO 1-12-2026): el contrato de adhesión 6635-2023 aplica solo a lo que opera
  // Travel Puzzle (hoy nada publicado); cada experiencia se rige por los términos de su proveedor. Texto aprobado por el PO.
  circuito: "Cotización detallada sin cargos ocultos. Cada experiencia la opera su proveedor bajo sus propios términos y condiciones, que puedes ver antes de pagar. Cambios y cancelaciones conforme a las condiciones de cada proveedor.",
  afiliado: "Lo reservas y pagas directamente con Kiwitaxi bajo sus propias políticas y términos de cancelación; Travel Puzzle te brinda apoyo informativo para contactar al proveedor si surge alguna incidencia.",
} as const;

/** §L literal del dictamen antes del ajuste del 17-12-2026 (oculto, reversible). */
// REQ-11458
export const LEGACY_TOUR_CON_COSTO = "Precio final a la vista en la moneda del operador, con su equivalente aproximado en pesos. Cancelación gratuita hasta 24/48 h antes según lo indicado en la ficha. Si el operador cancela la actividad, te reembolsamos el 100 % de lo pagado a Travel Puzzle.";

/** Paquete del 17-11 (bloque B), conservados por el dictamen para free tour y excursión. */
// REQ-10804
export const GUARANTEE_1711 = {
  freeTour: "Reservas gratis y cancelas sin costo hasta antes de empezar. Si el guía no puede dar el tour, te avisamos y te proponemos otra fecha.",
  excursion: "Punto de encuentro y hora confirmados por correo 48 h antes y el mismo día. Si necesitas algo antes, nos escribes por WhatsApp.",
} as const;

export type GuaranteeId = "tour-con-costo" | "boletos" | "circuito" | "free-tour" | "excursion" | ProviderGuarantee["id"];
export interface FichaGuarantee { id: GuaranteeId; text: string; /** REQ-11427: idioma del texto (es = el que obliga). */ lang?: string }

const EXCURSION_TIPOS = new Set(["excursion-dia", "excursion-de-un-dia", "visita-guiada"]);

/** Garantías específicas de la ficha, en orden; [] si no tiene. */
// REQ-10804
export function guaranteesFor(
  f: Pick<FichaModel, "provider" | "section" | "taxonomy" | "price" | "booking"> & Partial<Pick<FichaModel, "providerId" | "lang" | "id">>,
  opts: { freetourGuarantees?: boolean; providerGuarantees?: boolean } = {},
): FichaGuarantee[] {
  const tipo = f.taxonomy.tipo?.slug ?? "";
  if (f.provider === FREETOUR_PROVIDER) {
    return opts.freetourGuarantees === true && f.price === null && f.booking.chargedBy === "none"
      ? [{ id: "free-tour", text: GUARANTEE_1711.freeTour }]
      : [];
  }
  if (f.booking.chargedBy !== "travelpuzzle") return [];
  // REQ-11822: el transporte de una agencia (los buses de Big Bus) lleva la garantía de su proveedor; los demás traslados, ninguna.
  if (f.section === "traslados" && !(f.provider === TRIP_PROVIDER && opts.providerGuarantees === true)) return [];
  if (f.provider === TRIP_PROVIDER || tipo === "circuito") {
    // REQ-10889 (REQ-10888, «Solo las del proveedor»): en viajes de agencia, con la bandera, ya no sale el §L «circuito»
    // ni PROFECO; solo lo que consta del proveedor. Sin dato, nada (el bloque lleva solo el enlace a /terminos).
    if (opts.providerGuarantees === true) {
      const hechos = providerGuaranteesFor({ providerId: f.providerId ?? null, lang: f.lang ?? "es" });
      return verPolitica(f.id ?? "") ? hechos.filter((g) => g.id !== "proveedor-cancelacion") : hechos; // REQ-11965: caso por caso, sin tabla general
    }
    return [{ id: "circuito", text: GUARANTEE_L.circuito }];
  }
  if (tipo === "entradas") return [{ id: "boletos", text: GUARANTEE_L.boletos }];
  if (!f.price) return [];
  const out: FichaGuarantee[] = [{ id: "tour-con-costo", text: GUARANTEE_L.tourConCosto }];
  if (EXCURSION_TIPOS.has(tipo)) out.push({ id: "excursion", text: GUARANTEE_1711.excursion });
  return out;
}

/**
 * Cláusula de no-show §G (dictamen punto 12) en la ficha: solo en tours con costo cobrados por Travel Puzzle (los
 * que llevan la garantía §L «tour con costo»). Free tour, circuitos de agencia (su contrato), boletos, traslados y lo
 * que cobra un tercero no la llevan. null si no aplica.
 */
// REQ-10796
export function noShowFor(f: Pick<FichaModel, "provider" | "section" | "taxonomy" | "price" | "booking">): string | null {
  return guaranteesFor(f).some((g) => g.id === "tour-con-costo") ? NO_SHOW_G : null;
}

// REQ-10991: el enlace nombra al proveedor solo cuando existe su apartado en /terminos (ancla); sin ancla, el enlace
// general, sin prometer un documento que no está.
const COPY = {
  es: { heading: "Garantías", terms: "Consulta los términos y condiciones", termsOf: (p: string) => `Consulta los términos y condiciones de ${p}`, noShow: "Inasistencia (no-show) y puntualidad" },
  en: { heading: "Guarantees", terms: "See the terms and conditions", termsOf: (p: string) => `See the terms and conditions of ${p}`, noShow: "No-show and punctuality" },
  // REQ-11427
  pt: { heading: "Garantias", terms: "Consulte os termos e condições", termsOf: (p: string) => `Consulte os termos e condições de ${p}`, noShow: "Não comparecimento (no-show) e pontualidade" },
  fr: { heading: "Garanties", terms: "Consultez les conditions générales", termsOf: (p: string) => `Consultez les conditions générales de ${p}`, noShow: "Non-présentation (no-show) et ponctualité" },
  it: { heading: "Garanzie", terms: "Consulta i termini e le condizioni", termsOf: (p: string) => `Consulta i termini e le condizioni di ${p}`, noShow: "Mancata presentazione (no-show) e puntualità" },
  de: { heading: "Garantien", terms: "Allgemeine Geschäftsbedingungen ansehen", termsOf: (p: string) => `Allgemeine Geschäftsbedingungen von ${p} ansehen`, noShow: "Nichterscheinen (No-Show) und Pünktlichkeit" },
};

export interface GuaranteesNoShowView { heading: string; text: string; /** REQ-11427 */ lang?: string }
export interface GuaranteesBlockView { heading: string; items: FichaGuarantee[]; noShow?: GuaranteesNoShowView | null; termsHref: string; termsLabel: string; /** REQ-11189 */ sellerLine?: string | null; /** REQ-11243: RNT de la agencia, junto a «Vendido por». Sin el contrato de adhesión: REQ-10991 lo saca del bloque. */ registry?: { rnt: string | null }; /** REQ-11427: leyenda §J cuando algún texto legal sale traducido. */ aviso?: AvisoJView | null }

/** Bloque 21: garantías específicas (si hay) y, siempre, el enlace a T&C (con el ancla del proveedor si existe). */
// REQ-10848 REQ-10804 REQ-10796
export function guaranteesBlockView(
  f: Pick<FichaModel, "provider" | "section" | "taxonomy" | "price" | "booking" | "lang"> & Partial<Pick<FichaModel, "providerId" | "operator">>,
  opts: { freetourGuarantees?: boolean; providerGuarantees?: boolean; providerAnchor?: string | null } = {},
): GuaranteesBlockView {
  const c = COPY[f.lang as FichaLang] ?? COPY.en; // REQ-11427
  const anchor = (opts.providerAnchor ?? "").replace(/[^a-z0-9-]/gi, "");
  const noShow = noShowFor(f);
  const operator = (f.operator ?? "").trim();
  const termsLabel = anchor && operator ? c.termsOf(operator) : c.terms; // REQ-10991
  // REQ-11189: «Vendido por Travel Puzzle · Operado por X»; REQ-11209: en FREETOUR, «Reserva con Travel Puzzle · Operado por X».
  const sellerLine = !OPERATOR_AT_END ? null : f.provider === "freetour" ? bookedWithAndOperatedLabel(operator, f.lang) : soldAndOperatedLabel(operator, f.lang);
  // REQ-11427: traducción de cortesía de cada texto legal (el español obliga) y, si alguno salió traducido, la leyenda §J.
  const items = guaranteesFor(f, opts).map((g) => (g.lang ? g : { ...g, ...textoEn(g.text, f.lang) }));
  const ns = noShow ? textoLegalEn(noShow, f.lang) : null;
  const traducido = items.some((g) => g.lang && g.lang !== "es") || (ns?.traducido ?? false);
  const aviso = traducido ? avisoJ(f.lang, LEGAL_PATHS.terms) : null;
  return { heading: c.heading, items, noShow: ns ? { heading: c.noShow, text: ns.text, lang: ns.lang } : null, aviso, termsHref: anchor ? `${LEGAL_PATHS.terms}#${anchor}` : LEGAL_PATHS.terms, termsLabel, ...(sellerLine ? { sellerLine } : {}), registry: { rnt: credencialesView(f.lang).rnt } }; // REQ-11243 (solo RNT; REQ-10991)
}
