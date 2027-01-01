/**
 * REQ-290…294: autocompletado agrupado y página de cero resultados con salida (plan S3, SEARCH_SUGGEST_ENABLED).
 * Puro: recibe el catálogo en memoria y lo que ya resolvió el buscador tolerante (S2) y devuelve ids; la raíz
 * (src/search/suggest.ts) pone nombres y títulos. Sin Intl, sin fechas, sin azar (INC-001).
 */
import { conCostoPrimero, pideGratis } from "@/tours/lib/orden-origen"; // REQ-11116 REQ-11218 REQ-11248
import { esParteDeOtroNombre, splitDestination, type CatalogEntry } from "@/catalog/lib/query";
import { CATEGORY_GROUPS, categoryGroupOf } from "@/tours/lib/extra-filters";
import { fold, foldTokens } from "./normalize";
import { STOPWORDS } from "./words";
import type { FuzzyResult } from "./fuzzy";

/** Baymard / Booking: desde 3 caracteres, debounce 250–300 ms, máx. 10 en escritorio y 4–8 en celular. */
export const MIN_CHARS = 3;
export const DEBOUNCE_MS = 250;
export const MAX_ITEMS_DESKTOP = 10;
export const MAX_ITEMS_MOBILE = 6;
export const MAX_DESTINATIONS = 4;
export const MAX_TOURS = 4;
export const MAX_CATEGORIES = 2;
export const MAX_QUERY_CHARS = 80;
/** Grupos que no se sugieren: «otros» no dice nada, «varios días» no tiene tours y el transporte no es un tour (REQ-172). */
const HIDDEN_GROUPS = new Set(["otros", "varios-dias", "transporte"]);

export interface DestinationHit { kind: "city" | "country"; id: number; count: number; corrected: boolean }
export interface CategoryHit { id: string; count: number }
export interface SuggestPlan {
  /** texto que se buscó (con alias y corrección de S2) */
  text: string;
  /** hubo alias o corrección: «Mostrando resultados de…» */
  corrected: boolean;
  /** «¿Quisiste decir…?»: destinos sugeridos que NO se aplicaron */
  didYouMean: DestinationHit[];
  destinations: DestinationHit[];
  tourIds: string[];
  categories: CategoryHit[];
}

/** Texto del usuario recortado y sin caracteres de control; null si no alcanza para sugerir. */
// REQ-290
export function cleanQuery(q: string | null | undefined): string | null {
  const s = (q ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_CHARS);
  return [...fold(s)].filter((c) => c !== " ").length >= MIN_CHARS ? s : null;
}

interface Dest { kind: "city" | "country"; id: number; names: string[]; count: number }
function destinationsOf(entries: CatalogEntry[]): Dest[] {
  const map = new Map<string, Dest>();
  const add = (kind: "city" | "country", id: number, names: string[] | undefined) => {
    const k = `${kind}:${id}`;
    const d = map.get(k);
    if (d) { d.count++; return; }
    map.set(k, { kind, id, names: [...new Set((names ?? []).map(fold).filter(Boolean))], count: 1 });
  };
  for (const e of entries) { add("city", e.cityId, e.cityNames); add("country", e.countryId, e.countryNames); }
  return [...map.values()];
}

const byCount = (a: DestinationHit, b: DestinationHit) =>
  Number(b.corrected) - Number(a.corrected) || b.count - a.count || (a.kind === b.kind ? a.id - b.id : a.kind === "city" ? -1 : 1);

/** Destinos que empiezan con lo escrito (o con alguna de sus palabras) y el destino corregido, si lo hubo. */
// REQ-290
export function suggestDestinations(entries: CatalogEntry[], resolved: FuzzyResult, max = MAX_DESTINATIONS): DestinationHit[] {
  const fq = fold(resolved.text);
  if (!fq) return [];
  const corrected = new Set(resolved.changes.map((c) => fold(c.to)));
  const out: DestinationHit[] = [];
  for (const d of destinationsOf(entries)) {
    const isCorrected = d.names.some((n) => corrected.has(n));
    const suyo = (x: CatalogEntry) => (d.kind === "city" ? x.cityId : x.countryId) === d.id;
    const hit = isCorrected || d.names.some((n) => n.startsWith(fq) || n.includes(` ${fq}`)
      || (((fq.includes(" ") && fq.startsWith(n)) || fq.split(" ").includes(n)) && !esParteDeOtroNombre(entries, fq, n, suyo))); // REQ-12397
    if (hit) out.push({ kind: d.kind, id: d.id, count: d.count, corrected: isCorrected });
  }
  return out.sort(byCount).slice(0, max);
}

/** «¿Quisiste decir…?»: los destinos que S2 propuso sin aplicar. */
// REQ-291
export function didYouMean(entries: CatalogEntry[], resolved: FuzzyResult): DestinationHit[] {
  const wanted = (resolved.suggestions[0]?.options ?? []).map(fold);
  if (!wanted.length) return [];
  const dests = destinationsOf(entries);
  const out: DestinationHit[] = [];
  for (const w of wanted) {
    const d = dests.filter((x) => x.names.includes(w)).sort((a, b) => b.count - a.count)[0];
    if (d && !out.some((o) => o.kind === d.kind && o.id === d.id)) out.push({ kind: d.kind, id: d.id, count: d.count, corrected: false });
  }
  return out;
}

/** Tipos de actividad (los mismos filtros de /tours, REQ-051) cuyo nombre empieza con alguna palabra escrita. */
// REQ-290
export function suggestCategories(entries: CatalogEntry[], text: string, max = MAX_CATEGORIES): CategoryHit[] {
  const words = foldTokens(text).filter((w) => w.length >= MIN_CHARS && !STOPWORDS.has(w));
  if (!words.length) return [];
  const counts = new Map<string, number>();
  for (const e of entries) { const g = categoryGroupOf(e.categoryId); counts.set(g, (counts.get(g) ?? 0) + 1); }
  return CATEGORY_GROUPS
    .filter((g) => !HIDDEN_GROUPS.has(g.id) && (counts.get(g.id) ?? 0) > 0)
    .filter((g) => { const labelWords = new Set(Object.values(g.label).flatMap(foldTokens)); return words.some((w) => [...labelWords].some((l) => l.startsWith(w))); })
    .map((g) => ({ id: g.id, count: counts.get(g.id) ?? 0 }))
    .sort((a, b) => b.count - a.count || (a.id < b.id ? -1 : 1))
    .slice(0, max);
}

/**
 * Ids de tours para el texto ya resuelto, por número de reseñas. Como /tours (destino dentro del texto, palabra
 * completa y luego inicio de palabra), pero SIN el último recurso de subcadena: una sugerencia con «rma» dentro de
 * «germany» confunde (hallazgo del ensayo del 6 nov 2026).
 */
// REQ-290
// REQ-11116 REQ-11218: con `orden` (ORDEN_NO_FREETOUR_PRIMERO), primero lo con costo de otros proveedores, luego FREETOUR con costo y al final los free tours, en toda la lista y antes de recortar.
export function suggestTours(entries: CatalogEntry[], text: string, searchV2: boolean, max = MAX_TOURS, orden = false): { ids: string[]; total: number } {
  const split = searchV2 ? splitDestination(entries, text) : null;
  const pool = split ? entries.filter(split.match) : entries;
  const all = foldTokens(split ? split.rest : text);
  const words = all.filter((w) => !STOPWORDS.has(w)).length ? all.filter((w) => !STOPWORDS.has(w)) : all;
  let hits = pool;
  if (words.length) {
    const tokens = (x: CatalogEntry) => x.text.split(/[^a-z0-9\u00c0-\uffff]+/);
    const whole = pool.filter((x) => { const t = new Set(tokens(x)); return words.every((w) => t.has(w)); });
    hits = whole.length ? whole : pool.filter((x) => { const t = tokens(x); return words.every((w) => t.some((k) => k.startsWith(w))); });
    if (!hits.length && split) hits = pool; // REQ-122: si el resto no encuentra nada en el destino, todo el destino
  } else if (!split) hits = [];
  const sorted = [...hits].sort((a, b) => b.reviews - a.reviews || (a.id < b.id ? -1 : 1));
  const ordered = orden ? conCostoPrimero(sorted, (x) => ({ providerId: x.providerId, price: x.price, free: x.formato === "pieza-libre" }), { gratisPrimero: pideGratis(text) }) : sorted; // REQ-11218 REQ-11248
  const ids = ordered.slice(0, max).map((x) => x.id);
  return { ids, total: hits.length };
}

// REQ-290 REQ-291
export function planSuggestions(entries: CatalogEntry[], resolved: FuzzyResult, searchV2: boolean, orden = false): SuggestPlan {
  const destinations = suggestDestinations(entries, resolved);
  const tours = suggestTours(entries, resolved.text, searchV2, MAX_TOURS, orden); // REQ-11116
  const categories = suggestCategories(entries, resolved.text);
  // tope total: los destinos primero, luego tours y categorías (máx. 10 en escritorio; el celular corta a 6 al pintar)
  const room = MAX_ITEMS_DESKTOP - destinations.length;
  const tourIds = tours.ids.slice(0, Math.min(MAX_TOURS, Math.max(0, room)));
  return {
    text: resolved.text, corrected: resolved.changes.length > 0, didYouMean: didYouMean(entries, resolved),
    destinations, tourIds, categories: categories.slice(0, Math.max(0, room - tourIds.length)),
  };
}

// ── Cero resultados (REQ-292) ─────────────────────────────────────────────────────────────────────────────────

export interface Alternative { query: string; total: number; tourIds: string[] }
export interface RecoveryPlan {
  alternatives: Alternative[];
  /** si solo una alternativa trae algo, se aplica sola (Baymard) */
  autoApply: string | null;
  didYouMean: DestinationHit[];
  popular: DestinationHit[];
  categories: CategoryHit[];
}
export const MAX_ALTERNATIVES = 3;
export const PREVIEW_TOURS = 3;
export const MAX_POPULAR = 6;

/** Búsquedas alternativas quitando una palabra a la vez (las palabras vacías no cuentan). */
// REQ-292
export function dropOneWord(text: string): string[] {
  const words = (text ?? "").trim().split(/\s+/).filter(Boolean);
  const content = words.filter((w) => !STOPWORDS.has(fold(w))).slice(0, 8); // REQ-12267: tope de vueltas al catálogo
  if (content.length < 2) return [];
  const out = new Set<string>();
  for (const w of content) {
    const alt = content.filter((x) => x !== w).join(" ");
    if (alt) out.add(alt);
  }
  return [...out];
}

// REQ-292
export function planRecovery(entries: CatalogEntry[], resolved: FuzzyResult, searchV2: boolean, orden = false): RecoveryPlan {
  const alternatives = dropOneWord(resolved.text)
    .map((query) => { const r = suggestTours(entries, query, searchV2, PREVIEW_TOURS, orden); return { query, total: r.total, tourIds: r.ids }; })
    .filter((a) => a.total > 0)
    .sort((a, b) => b.total - a.total || (a.query < b.query ? -1 : 1))
    .slice(0, MAX_ALTERNATIVES);
  const popular = destinationsOf(entries).filter((d) => d.kind === "city")
    .map((d) => ({ kind: d.kind, id: d.id, count: d.count, corrected: false }))
    .sort(byCount).slice(0, MAX_POPULAR);
  const counts = new Map<string, number>();
  for (const e of entries) { const g = categoryGroupOf(e.categoryId); counts.set(g, (counts.get(g) ?? 0) + 1); }
  const categories = CATEGORY_GROUPS.filter((g) => !HIDDEN_GROUPS.has(g.id) && (counts.get(g.id) ?? 0) > 0)
    .map((g) => ({ id: g.id, count: counts.get(g.id)! })).sort((a, b) => b.count - a.count || (a.id < b.id ? -1 : 1)).slice(0, 4);
  return { alternatives, autoApply: alternatives.length === 1 ? alternatives[0].query : null, didYouMean: didYouMean(entries, resolved), popular, categories };
}

/**
 * Recorta a `max` sin dejar fuera ningún grupo: una de cada grupo por vuelta, en el orden en que llegan (UX-81, UX-83).
 */
// REQ-11820
export function repartir<T extends { group: string }>(items: T[], max: number): T[] {
  const porGrupo = new Map<string, T[]>();
  for (const it of items) porGrupo.set(it.group, [...(porGrupo.get(it.group) ?? []), it]);
  const vueltas = items.map((it) => ({ it, vuelta: porGrupo.get(it.group)!.indexOf(it) })).sort((a, b) => a.vuelta - b.vuelta);
  const elegidas = new Set(vueltas.slice(0, max).map((x) => x.it));
  return items.filter((it) => elegidas.has(it));
}

/** Lo que se pinta: 9 en escritorio o 6 en celular, más «Ver todos los resultados» si hay algo que se compra (UX-81, UX-88). */
// REQ-11820
export function visibles<T extends { group: string }>(items: T[], celular: boolean, verTodos: T): T[] {
  const lista = repartir(items, celular ? MAX_ITEMS_MOBILE : MAX_ITEMS_DESKTOP - 1);
  return items.some((it) => !["guide", "didYouMean"].includes(it.group)) ? [...lista, verTodos] : lista;
}

// ── Presentación (puro, para el cliente) ──────────────────────────────────────────────────────────────────────

export interface Segment { text: string; strong: boolean }

/** Pliega letra por letra sin cambiar posiciones (para resaltar sobre el texto original). */
const foldChar = (c: string) => fold(c) || (c === " " ? " " : "");

/**
 * REQ-290, REQ-11820: resalta lo escrito dentro de cada sugerencia. Nuestras sugerencias lo traen en cualquier lugar del
 * nombre, y en ese caso NN/g pide resaltar lo escrito (UX-85). Palabra por palabra, sin acentos ni mayúsculas.
 */
// REQ-290 REQ-11820
export function highlight(label: string, typed: string): Segment[] {
  const chars = [...label];
  const folded = chars.map(foldChar);
  const words = foldTokens(typed).filter((w) => w.length > 1 && !STOPWORDS.has(w));
  let flat = "";
  const start = folded.map((f) => { const at = flat.length; flat += f; return at; });
  const strong = chars.map(() => false);
  chars.forEach((_, i) => {
    if (i > 0 && /[\p{L}\p{N}]/u.test(chars[i - 1])) return; // solo al inicio de una palabra
    const w = words.filter((x) => flat.startsWith(x, start[i])).sort((a, b) => b.length - a.length)[0];
    if (w) for (let k = i; k < chars.length && start[k] < start[i] + w.length; k++) strong[k] = true;
  });
  const segs: Segment[] = [];
  chars.forEach((c, i) => { const last = segs.at(-1); if (last?.strong === strong[i]) last.text += c; else segs.push({ text: c, strong: strong[i] }); });
  return segs;
}

/** REQ-293: flechas, Inicio/Fin y Escape sobre la lista (-1 = el cuadro de texto). */
// REQ-293
export function nextActive(active: number, key: string, count: number): number {
  if (count <= 0) return -1;
  switch (key) {
    case "ArrowDown": return active + 1 >= count ? 0 : active + 1;
    case "ArrowUp": return active <= 0 ? count - 1 : active - 1;
    case "Home": return 0;
    case "End": return count - 1;
    case "Escape": return -1;
    default: return active;
  }
}

/** REQ-1615: lo mínimo de un viaje propio o de agencia para sugerirlo (catálogo único, REQ-1605). */
export interface TripSuggestEntry {
  id: string;
  title: string;
  /** Ruta pública de la ficha (`/viajes/...`). */
  path: string;
  countries: string[];
  cities: string[];
  /** Países ya traducidos (texto), tal como los muestra la tarjeta. */
  places: string;
  /** REQ-11826: autobús turístico; va en su grupo, con otras formas de pedirlo. */
  transporte?: boolean;
  otras?: string;
}

export const MAX_TRIPS = 2;

/**
 * Viajes que coinciden con lo escrito: todas las palabras deben estar en el título o en el lugar
 * (ciudad, país o código ISO). El título pesa más que el lugar; el orden original desempata.
 */
// REQ-1615
export function suggestTrips(trips: TripSuggestEntry[], text: string, max = MAX_TRIPS): TripSuggestEntry[] {
  const words = foldTokens(text).filter((w) => w.length >= 3 && !STOPWORDS.has(w));
  if (!words.length) return [];
  const scored = trips.flatMap((t) => {
    const title = fold(t.title);
    const place = fold([...t.cities, ...t.countries, t.places, t.otras ?? ""].join(" "));
    let score = 0;
    for (const w of words) {
      if (title.includes(w)) score += 2;
      else if (place.includes(w)) score += 1;
      else return [];
    }
    return [{ t, score }];
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, max).map((x) => x.t);
}
