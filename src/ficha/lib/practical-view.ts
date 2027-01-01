/**
 * REQ-10828, REQ-10829, REQ-10830 · Ficha única, ola 7, bloques 10 «Incluye / No incluye» (una columna si falta la
 * otra), 11 «Punto de encuentro y mapa» (punto exacto con «Cómo llegar», o círculo de «Zona aproximada» sin botón;
 * decisión 28, REQ-10606) y 12 «Opciones y precios» (tarjetas por opción, con y sin traslado; oculto con una sola).
 * Los adicionales del proveedor llegan en la ola 12 (REQ-10636). Sin dato, el bloque no sale; nunca «N/D». Puro.
 */
import { etiquetaConfort } from "@/ficha/lib/confort";
import type { FichaLang, FichaMeeting, FichaOption } from "./model";
import { formatAmount, localPrice, localPriceUrl, type FxTable } from "./local-price";
import { meetingGroups, type MeetingGroup } from "./meeting-groups";
import { unidadPrecio } from "./unidad-precio";

const clean = (items: string[]) => [...new Set(items.map((s) => s.trim()).filter(Boolean))];

export interface IncludesView { includes: string[]; excludes: string[]; columns: 0 | 1 | 2 }

/** Bloque 10: dos columnas solo si hay las dos; con una, una columna; sin ninguna, no sale. */
// REQ-10828
export function includesView(includes: string[], excludes: string[]): IncludesView {
  const inc = clean(includes);
  const exc = clean(excludes);
  const columns = ((inc.length > 0 ? 1 : 0) + (exc.length > 0 ? 1 : 0)) as 0 | 1 | 2;
  return { includes: inc, excludes: exc, columns };
}

/** REQ-11071: con texto de varios renglones (por temporada), la lista en grupos; si no, no viene. */
type MeetingExtra = { groups?: MeetingGroup[] };
export type MeetingView =
  | ({ kind: "exact"; lat: number; lng: number; title: string | null; directionsUrl: string } & MeetingExtra)
  | ({ kind: "zone"; lat: number; lng: number; radiusM: number; title: string | null } & MeetingExtra)
  | ({ kind: "text"; title: string } & MeetingExtra);

const validCoord = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

/**
 * Bloque 11: punto exacto → mapa y «Cómo llegar»; zona → círculo sin botón (decisión 28); sin coordenadas válidas,
 * solo el texto del punto si lo hay; sin nada, null (el bloque no sale). Nunca un centro inventado (0,0).
 */
// REQ-10829 REQ-11071
export function meetingView(m: FichaMeeting, text?: string | null): MeetingView | null {
  const title = m.title?.trim() || null;
  const groups = meetingGroups(text);
  const extra: MeetingExtra = groups ? { groups } : {}; // REQ-11071 (pedido de ficha C3)
  if (m.kind === "exact" && validCoord(m.lat, m.lng)) {
    return { kind: "exact", lat: m.lat, lng: m.lng, title, directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}`, ...extra };
  }
  if (m.kind === "zone" && validCoord(m.lat, m.lng) && m.radiusM > 0) {
    return { kind: "zone", lat: m.lat, lng: m.lng, radiusM: m.radiusM, title, ...extra };
  }
  return title ? { kind: "text", title, ...extra } : null;
}

export interface OptionCard {
  /** REQ-12302: nivel de confort del hotel; solo con la bandera. */
  level?: string;
  id: string;
  name: string;
  /** REQ-10997 (pedido de ficha D2/F7): salidas de la opción como etiquetas («09:00 · 10:00…»); vacío si no hay hora. */
  startTimes: string[];
  /** Precio en la moneda del proveedor, igual para todos (el HTML va en caché, REQ-3318). */
  priceLabel: string | null;
  /** REQ-10879: ruta para que el navegador pida el precio en la moneda del visitante; null = no se pide. */
  localUrl: string | null;
  /** REQ-11458 (PO, 17 dic 2026): nota chica con la moneda del proveedor cuando el precio va en pesos finales. */
  note?: string | null;
  transfer: string | null;
  startTime: string | null;
}

interface OptionCopy { per: Record<"person" | "group" | "total", string>; withTransfer: string; withoutTransfer: string }
const OPTION_COPY: Record<FichaLang, OptionCopy> = {
  es: { per: { person: "por persona", group: "por grupo", total: "en total" }, withTransfer: "Con traslado", withoutTransfer: "Sin traslado" },
  en: { per: { person: "per person", group: "per group", total: "in total" }, withTransfer: "With transfer", withoutTransfer: "Without transfer" },
  pt: { per: { person: "por pessoa", group: "por grupo", total: "no total" }, withTransfer: "Com traslado", withoutTransfer: "Sem traslado" },
  fr: { per: { person: "par personne", group: "par groupe", total: "au total" }, withTransfer: "Avec transfert", withoutTransfer: "Sans transfert" },
  de: { per: { person: "pro Person", group: "pro Gruppe", total: "insgesamt" }, withTransfer: "Mit Transfer", withoutTransfer: "Ohne Transfer" },
  it: { per: { person: "a persona", group: "a gruppo", total: "in totale" }, withTransfer: "Con transfer", withoutTransfer: "Senza transfer" },
};

/**
 * Bloque 12: una tarjeta por opción con su precio final (el del modelo, que solo trae precios públicos; nunca el neto),
 * «Con / Sin traslado» solo si el proveedor lo dice. Con una opción o ninguna, lista vacía: el bloque no sale.
 * REQ-10879 (ola 9, decisión 32): el texto va en la moneda del proveedor (igual para todos) y, con `localCurrency`,
 * cada opción con precio lleva `localUrl` para que el navegador pida su precio local a `/api/precio-local`, como el
 * panel (REQ-10874); sin precio no hay nada que convertir.
 */
// REQ-10997: el nombre de una opción de Tangol es «Título · HH:MM»; para agrupar se quita la hora del final.
const TIME_SUFFIX = /\s*[·\-–]\s*\d{1,2}:\d{2}\s*(?:hs?)?$/i;
const baseName = (name: string) => name.replace(TIME_SUFFIX, "").trim();
/** REQ-11085: hora de salida al final del nombre («… · 09:00», «… - 10:30 hs») cuando el proveedor no la manda aparte. */
// REQ-11085
const timeInName = (name: string): string | null => {
  const m = /[·\-–]\s*(\d{1,2}):(\d{2})\s*(?:hs?)?$/i.exec(name.trim());
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
};

// REQ-10830 REQ-10879 REQ-10997
export function optionCards(options: FichaOption[], lang: FichaLang, opts: { localCurrency?: boolean; /** REQ-11211 */ cobroStripe?: boolean; /** REQ-11458 */ fx?: FxTable | null; /** REQ-12302 */ confort?: boolean } = {}): OptionCard[] {
  if (options.length <= 1) return [];
  const c = OPTION_COPY[lang] ?? OPTION_COPY.es;
  const cards: OptionCard[] = options
    .filter((o) => o.name.trim() !== "")
    .map((o) => {
      // REQ-11458 (PO, 17 dic 2026): si cobra Stripe, el servidor ya pinta los pesos finales (+3 %) y la moneda del
      // proveedor en la nota, igual para todos (sin país: el HTML va en caché); sin tasas, se queda el texto de antes.
      const fin = opts.cobroStripe && opts.fx && o.price && o.price.amount > 0 && o.price.currency !== "MXN"
        ? localPrice(o.price, { visitorCountry: null, fx: opts.fx, lang, cobroStripe: true }) : null;
      const pesos = fin && fin.charge?.currency === "MXN" ? fin : null;
      return {
      id: o.id,
      name: o.name.trim(),
      startTimes: o.startTime?.trim() ? [o.startTime.trim()] : timeInName(o.name) ? [timeInName(o.name) as string] : [], // REQ-11085
      priceLabel: pesos ? pesos.text : o.price && o.price.amount > 0 ? `${formatAmount(o.price.amount, o.price.currency, lang)} ${unidadPrecio(o.price, c.per, lang)}` : null,
      ...(pesos?.note ? { note: pesos.note } : {}),
      localUrl: opts.localCurrency && o.price && o.price.amount > 0 ? localPriceUrl(o.price, lang, { cobroStripe: opts.cobroStripe }) : null, // REQ-10879, REQ-11211
      transfer: o.transferIncluded === null ? null : o.transferIncluded ? c.withTransfer : c.withoutTransfer,
      startTime: o.startTime?.trim() || timeInName(o.name),
    }; });
  // REQ-10997 (pedido de ficha D2/F7): opciones que solo cambian de hora (mismo nombre base, precio y traslado) se
  // juntan en una tarjeta con las salidas como etiquetas, sin repetir la hora en el nombre.
  const groups = new Map<string, OptionCard>();
  for (const card of cards) {
    const name = baseName(card.name);
    const key = `${name}\u0000${card.priceLabel ?? ""}\u0000${card.transfer ?? ""}`;
    const g = groups.get(key);
    if (!g) { groups.set(key, { ...card, name, startTimes: [...card.startTimes] }); continue; }
    for (const t of card.startTimes) if (!g.startTimes.includes(t)) g.startTimes.push(t);
  }
  const grouped = [...groups.values()].map((g) => ({ ...g, startTimes: [...g.startTimes].sort(), startTime: g.startTimes.length === 1 ? g.startTimes[0] : null }));
  if (grouped.length === 1 && grouped[0].startTimes.length <= 1) return [];
  if (!opts.confort) return grouped;
  // REQ-12302: el nivel se calcula del nombre ya agrupado.
  return grouped.map((g) => { const n = etiquetaConfort(g.name, lang); return n ? { ...g, level: n } : g; });
}

/** REQ-10997 (F7): con una sola tarjeta de salidas el bloque se llama «Horarios de salida»; si no, «Opciones y precios». */
// REQ-10997
export function optionsHeading(cards: OptionCard[], lang: FichaLang): string {
  return cards.length === 1 && cards[0].startTimes.length > 1 ? practicalText("horarios", lang) : practicalText("opciones", lang);
}

type PracticalHeading = "incluye" | "noIncluye" | "puntoDeEncuentro" | "opciones" | "horarios" | "comoLlegar" | "zona" | "zonaNota";
const HEADINGS: Record<PracticalHeading, Record<FichaLang, string>> = {
  incluye: { es: "Incluye", en: "Included", pt: "Inclui", fr: "Inclus", de: "Inklusive", it: "Incluso" },
  noIncluye: { es: "No incluye", en: "Not included", pt: "Não inclui", fr: "Non inclus", de: "Nicht inklusive", it: "Non incluso" },
  puntoDeEncuentro: { es: "Punto de encuentro", en: "Meeting point", pt: "Ponto de encontro", fr: "Point de rendez-vous", de: "Treffpunkt", it: "Punto d'incontro" },
  opciones: { es: "Opciones y precios", en: "Options and prices", pt: "Opções e preços", fr: "Options et prix", de: "Optionen und Preise", it: "Opzioni e prezzi" },
  horarios: { es: "Horarios de salida", en: "Departure times", pt: "Horários de saída", fr: "Horaires de départ", de: "Abfahrtszeiten", it: "Orari di partenza" }, // REQ-10997
  comoLlegar: { es: "Cómo llegar", en: "Get directions", pt: "Como chegar", fr: "Itinéraire", de: "Route", it: "Indicazioni" },
  zona: { es: "Zona aproximada", en: "Approximate area", pt: "Área aproximada", fr: "Zone approximative", de: "Ungefähres Gebiet", it: "Zona approssimativa" },
  zonaNota: { es: "el punto exacto se confirma al reservar.", en: "the exact point is confirmed when you book.", pt: "o ponto exato é confirmado na reserva.", fr: "le point exact est confirmé à la réservation.", de: "der genaue Ort wird bei der Buchung bestätigt.", it: "il punto esatto viene confermato alla prenotazione." },
};

/** REQ-10908: la línea de recogida (la de la plantilla vieja, `hotel` de `tripCopy`, en español e inglés). */
const PICKUP: Record<FichaLang, string> = {
  es: "También te recogemos en tu hotel.",
  en: "Hotel pickup also available.",
  pt: "Também buscamos você no seu hotel.",
  fr: "Prise en charge possible à votre hôtel.",
  de: "Abholung vom Hotel ebenfalls möglich.",
  it: "Disponibile anche il ritiro in hotel.",
};

/**
 * Bloque 11: «También te recogemos en tu hotel» solo si el proveedor dice que recoge (`true`); `false`, null o sin dato,
 * null y no sale nada (nunca se adivina). Regla de dominio para todos los proveedores (REQ-10709).
 */
// REQ-10908
export function pickupLine(hotelPickup: boolean | null | undefined, lang: FichaLang): string | null {
  return hotelPickup === true ? PICKUP[lang] ?? PICKUP.es : null;
}

/** REQ-10901: punto final del bloque 11. */
export type EndPointView =
  | { kind: "text"; label: string; text: string }
  | { kind: "map"; label: string; text: string; mapUrl: string }
  | { kind: "same"; text: string };

const END_COPY: Record<FichaLang, { label: string; same: string }> = {
  es: { label: "Termina en", same: "Regresa al mismo punto de encuentro." },
  en: { label: "Ends at", same: "Returns to the meeting point." },
  pt: { label: "Termina em", same: "Volta ao mesmo ponto de encontro." },
  fr: { label: "Se termine à", same: "Retour au point de rendez-vous." },
  de: { label: "Endet in", same: "Rückkehr zum Treffpunkt." },
  it: { label: "Termina a", same: "Ritorno al punto d'incontro." },
};
const norm = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
/** Textos del proveedor que ya dicen que regresa al inicio (es/en/pt). */
const SAME_TEXT = /^(el )?mismo punto|^regres[ao] al (mismo )?punto|^same (as )?(the )?(meeting|starting|start) ?(point|location)?|^returns? to (the )?(meeting|starting|start)|^mesmo ponto/;

/**
 * Bloque 11: dónde termina. Igual al punto de encuentro (mismo texto o el proveedor lo dice) → «Regresa al mismo punto de
 * encuentro»; con coordenadas válidas → «Termina en» con enlace al mapa; si no, el texto. Sin dato, null (no sale nada).
 */
// REQ-10901
export function endPointView(end: { text: string; lat: number | null; lng: number | null } | null | undefined, meetingTitle: string | null | undefined, lang: FichaLang): EndPointView | null {
  const text = end?.text?.trim();
  if (!end || !text) return null;
  const c = END_COPY[lang] ?? END_COPY.es;
  if ((meetingTitle && norm(text) === norm(meetingTitle)) || SAME_TEXT.test(norm(text))) return { kind: "same", text: c.same };
  if (end.lat !== null && end.lng !== null && validCoord(end.lat, end.lng)) {
    return { kind: "map", label: c.label, text, mapUrl: `https://www.google.com/maps/search/?api=1&query=${end.lat},${end.lng}` };
  }
  return { kind: "text", label: c.label, text };
}

/** Textos de los bloques 10–12 en el idioma del sitio. */
// REQ-10828 REQ-10829 REQ-10830
export const practicalText = (key: PracticalHeading, lang: FichaLang): string => HEADINGS[key][lang] ?? HEADINGS[key].es;
