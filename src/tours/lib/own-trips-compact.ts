/**
 * REQ-10979 parte 2 (ola 15, REQ-1560/1562/1563): sobre la versión compacta de #847, los viajes de /tours bajan más.
 * Medición en producción del 2-12-2026 (246 viajes): `ownTripsPacked` 217 KB de un payload RSC de 287 KB.
 * - Textos repetidos (nota del tipo de cambio, proveedor) viajan una vez en `notes`; cada viaje lleva su índice.
 * - Precio como `[main, original, nota]` (nota -1 = sin nota).
 * - Ruta `/viajes/<slug>-<código>`: viaja solo `<slug>`; foto `/api/viajes/foto/<llave>`: viaja solo la llave.
 * - Fechas como número de día (desde 1970-01-01); un tramo de un solo día es el número, si no `[día, días]`.
 * - `mapPoint` como `[lat, lng]`; `formato` no viaja si es igual a `kind`.
 * Si algo no sigue el patrón, viaja como en #847 (nunca se pierde un dato). Puro: sin base, sin `fetch`, sin `Intl`.
 */
import type { TripCard } from "@/trips/public-load";
import { packOwnTrips, unpackOwnTrips, type DateRun, type PackedTrip } from "./own-trips-payload";

type Price = NonNullable<PackedTrip["price"]>;
type Run = number | [day: number, days: number];

export interface CompactTrip extends Omit<PackedTrip, "path" | "image" | "dateRuns" | "mapPoint" | "price" | "provider" | "formato"> {
  path?: string; slug?: string;
  image?: string | null; img?: string;
  runs?: Run[];
  /** Respaldo: tramos cuyo inicio no es un día ISO viajan como en #847. */
  dateRuns?: DateRun[];
  mapPoint?: [lat: number, lng: number] | null;
  price?: null; pr?: [main: string, original: string | null, note: number];
  provider?: string | null; pv?: number;
  /** Sin la llave: igual a `kind`. `null`: el viaje no tiene formato. */
  formato?: string | null;
}

export interface CompactTrips { notes: string[]; trips: CompactTrip[] }

const TRIP_PREFIX = "/viajes/";
const IMAGE_PREFIX = "/api/viajes/foto/";
const DAY_MS = 864e5;
const dayNum = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;
const isoOf = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function table() {
  const notes: string[] = [];
  const index = new Map<string, number>();
  const idx = (s: string) => {
    let i = index.get(s);
    if (i === undefined) { i = notes.push(s) - 1; index.set(s, i); }
    return i;
  };
  return { notes, idx };
}

const shortPath = (path: string, code: string): string | null => {
  const tail = code ? `-${code.toLowerCase()}` : "";
  if (!tail || !path.startsWith(TRIP_PREFIX) || !path.endsWith(tail)) return null;
  const slug = path.slice(TRIP_PREFIX.length, path.length - tail.length);
  return slug ? slug : null;
};

// REQ-10979
export function compactOwnTrips(packed: readonly PackedTrip[]): CompactTrips {
  const { notes, idx } = table();
  const trips = packed.map((p) => {
    const { path, image, dateRuns, mapPoint, price, provider, formato, ...rest } = p;
    const c: CompactTrip = { ...rest };
    const slug = shortPath(path, p.code);
    if (slug !== null) c.slug = slug; else c.path = path;
    if (typeof image === "string" && image.startsWith(IMAGE_PREFIX) && image.length > IMAGE_PREFIX.length) c.img = image.slice(IMAGE_PREFIX.length);
    else c.image = image;
    if (dateRuns !== undefined) {
      c.runs = dateRuns.every(([d]) => ISO_DAY.test(d))
        ? dateRuns.map(([d, n]) => (n === 1 ? dayNum(d) : [dayNum(d), n] as [number, number]))
        : undefined;
      if (c.runs === undefined) c.dateRuns = dateRuns;
    }
    if (mapPoint !== undefined) c.mapPoint = mapPoint ? [mapPoint.lat, mapPoint.lng] : null;
    if (price) c.pr = [price.main, price.original, price.rateNote === null ? -1 : idx(price.rateNote)];
    else if (price === null) c.price = null;
    if (typeof provider === "string") c.pv = idx(provider);
    else if (provider !== undefined) c.provider = provider;
    if (formato === undefined) c.formato = null;
    else if (formato !== p.kind) c.formato = formato;
    return c;
  });
  return { notes, trips };
}

// REQ-10979
export function expandOwnTrips({ notes, trips }: CompactTrips): PackedTrip[] {
  return trips.map((c) => {
    const { slug, path, img, image, runs, mapPoint, pr, price, pv, provider, formato, ...rest } = c;
    const p = { ...rest } as PackedTrip;
    p.path = slug !== undefined ? `${TRIP_PREFIX}${slug}-${c.code.toLowerCase()}` : (path as string);
    p.image = img !== undefined ? `${IMAGE_PREFIX}${img}` : (image ?? null);
    if (runs !== undefined) p.dateRuns = runs.map((r): DateRun => (typeof r === "number" ? [isoOf(r), 1] : [isoOf(r[0]), r[1]]));
    if (mapPoint !== undefined) p.mapPoint = mapPoint ? { lat: mapPoint[0], lng: mapPoint[1] } : null;
    if (pr) p.price = { main: pr[0], original: pr[1], rateNote: pr[2] < 0 ? null : notes[pr[2]] } as Price;
    else p.price = price ?? null;
    if (pv !== undefined) p.provider = notes[pv];
    else if ("provider" in c) p.provider = provider;
    if (formato === undefined) p.formato = c.kind;
    else if (formato !== null) p.formato = formato;
    return p;
  });
}

/** REQ-10979: lo que `/tours` manda al navegador (servidor). */
export const packTripsForBrowser = (cards: readonly TripCard[]): CompactTrips => compactOwnTrips(packOwnTrips(cards));

/** REQ-10979: lo que el navegador desempaca una vez (mismos filtros, tarjetas y mapa). */
export const unpackTripsInBrowser = (compact: CompactTrips): TripCard[] => unpackOwnTrips(expandOwnTrips(compact));
