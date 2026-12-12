/**
 * REQ-11307 (sirve a REQ-1562 y REQ-1563): el HTML inicial de /tours ya no lleva los 246 viajes propios.
 * Medición en producción del 12-12-2026: `ownTripsCompact` pesaba 180 KB de 261 KB del payload RSC, aunque la primera
 * pintura solo muestra 24 tarjetas.
 * - `ownTripsView`: lo que la página pinta de los viajes con unos filtros (la lista que coincide, el conteo del encabezado,
 *   los conteos por formato y los tipos de los chips). Una sola pasada; antes se filtraba 3 veces por render.
 * - `ownTripsFirstPaint`: lo mismo calculado en el servidor, pero solo con las primeras 24 tarjetas (compactas).
 * - La lista completa se pide después (`ownTripsUrl`, misma `packTripsForBrowser`) en tiempo ocioso o al primer cambio.
 * Puro: sin base, sin `fetch`, sin `Intl`.
 */
import type { TripCard } from "@/trips/public-load";
import { isToursKindFilter, matchesToursFilter, type ToursKindFilter } from "@/trips/lib/public";
import { PAGE_STEP } from "@/trips/lib/paging";
import { experienciasDisponibles } from "./available";
import { parseExtraFilters, type ExtraFilters } from "./extra-filters";
import { packTripsForBrowser, unpackTripsInBrowser, type CompactTrips } from "./own-trips-compact";

/** Los filtros de la página que tocan a los viajes propios (los mismos de `matchesToursFilter`). */
export interface OwnTripsQuery {
  countryCode: string | null;
  kind: ToursKindFilter;
  search?: string;
  cityName?: string | null;
  minPrice?: number;
  maxPrice?: number;
  extra: ExtraFilters;
  /** T4: con la taxonomía, los chips son de formato y el tipo no filtra. */
  taxonomy: boolean;
}

/** Lo que /tours pinta de los viajes propios con unos filtros. */
export interface OwnTripsView {
  /** Viajes publicados (sin filtros): decide si la sección y los chips de tipo existen. */
  total: number;
  /** Tipos presentes (sin repetir), para los chips viejos por tipo. */
  kinds: string[];
  /** Los que coinciden con los filtros. En la primera pintura, solo las primeras `PAGE_STEP`. */
  matches: TripCard[];
  /** Cuántos coinciden (aunque `matches` venga recortada). */
  matchCount: number;
  /** Lo que suman al total «experiencias disponibles» (REQ-1346: sin transporte). */
  available: number;
  /** T4 (REQ-412): conteo por formato con los mismos filtros salvo el formato (vacío sin taxonomía). */
  formatCounts: Record<string, number>;
}

/** Lo que el servidor manda para la primera pintura: los números y solo las tarjetas visibles. */
export interface OwnTripsFirstPaint extends Omit<OwnTripsView, "matches"> {
  visible: CompactTrips;
}

// REQ-11307: el tipo de la URL (?tipo=), igual que el estado inicial de ToursPageClient (REQ-172: transporte no es filtro).
export function parseToursKind(k: string | null | undefined): ToursKindFilter {
  return k === "free" || (k && isToursKindFilter(k)) ? (k as ToursKindFilter) : "all";
}

// REQ-11307
export function ownTripsView(trips: readonly TripCard[], q: OwnTripsQuery): OwnTripsView {
  const base = { countryCode: q.countryCode, search: q.search, cityName: q.cityName, minPrice: q.minPrice, maxPrice: q.maxPrice };
  const matchFilter = { ...base, kind: q.taxonomy ? ("all" as const) : q.kind, ...q.extra };
  const formatFilter = { ...base, kind: "all" as const, ...q.extra, formatos: [] };
  const matches: TripCard[] = [];
  const formatCounts: Record<string, number> = {};
  const kinds = new Set<string>();
  for (const t of trips) {
    kinds.add(t.kind);
    if (matchesToursFilter(t, matchFilter)) matches.push(t);
    if (q.taxonomy && t.formato && matchesToursFilter(t, formatFilter)) formatCounts[t.formato] = (formatCounts[t.formato] ?? 0) + 1;
  }
  return { total: trips.length, kinds: [...kinds], matches, matchCount: matches.length, available: experienciasDisponibles(0, matches), formatCounts };
}

// REQ-11307: servidor. Calcula sobre lo mismo que ve el navegador (empacar y desempacar) para que nada difiera al hidratar.
export function ownTripsFirstPaint(cards: readonly TripCard[], q: OwnTripsQuery): OwnTripsFirstPaint {
  const seen = unpackTripsInBrowser(packTripsForBrowser(cards));
  const { matches, ...rest } = ownTripsView(seen, q);
  return { ...rest, visible: packTripsForBrowser(matches.slice(0, PAGE_STEP)) };
}

// REQ-11307: navegador. La vista de la primera pintura, idéntica a la del servidor.
export function viewFromFirstPaint({ visible, ...rest }: OwnTripsFirstPaint): OwnTripsView {
  return { ...rest, matches: unpackTripsInBrowser(visible) };
}

/**
 * REQ-11307: los filtros de la URL como los lee ToursPageClient en su primer render. La ciudad va en null porque sus
 * nombres llegan del navegador después de hidratar (useCitiesFromAPI), igual que hoy en la primera pintura.
 */
export function ownTripsQueryFromParams(q: URLSearchParams, opts: { countryCodeById: Record<number, string>; today: string; taxonomy: boolean }): OwnTripsQuery {
  const countryId = q.get("countryId") ? parseInt(q.get("countryId")!, 10) : undefined;
  const minPrice = q.get("minPrice");
  const maxPrice = q.get("maxPrice");
  return {
    countryCode: countryId ? opts.countryCodeById[countryId] ?? null : null,
    kind: parseToursKind(q.get("tipo")),
    search: q.get("search") || undefined,
    cityName: null,
    minPrice: minPrice ? parseFloat(minPrice) : undefined,
    maxPrice: maxPrice ? parseFloat(maxPrice) : undefined,
    extra: parseExtraFilters(q, opts.today, { taxonomy: opts.taxonomy }),
    taxonomy: opts.taxonomy,
  };
}

const LANGS = ["en", "es", "pt", "de", "fr", "it"] as const;

// REQ-11307: idioma válido de la ruta de la lista completa (null = inválido).
export function ownTripsLang(lang: string | null | undefined): string | null {
  return lang && (LANGS as readonly string[]).includes(lang) ? lang : null;
}

// REQ-11307: ruta GET cacheable de la lista completa (compacta, la misma `packTripsForBrowser`).
export const ownTripsUrl = (lang: string) => `/api/tours/viajes?lang=${encodeURIComponent(lang)}`;

// REQ-11307: lo que llega de la ruta se revisa antes de usarlo; si no tiene la forma, se queda la primera pintura.
export function isCompactTrips(x: unknown): x is CompactTrips {
  if (!x || typeof x !== "object") return false;
  const { notes, trips } = x as { notes?: unknown; trips?: unknown };
  return Array.isArray(notes) && notes.every((n) => typeof n === "string")
    && Array.isArray(trips) && trips.every((t) => !!t && typeof t === "object" && typeof (t as { id?: unknown }).id === "string" && typeof (t as { kind?: unknown }).kind === "string" && typeof (t as { code?: unknown }).code === "string");
}
