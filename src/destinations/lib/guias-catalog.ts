/**
 * REQ-10963 (decisión A del PO, 29-11-2026, REQ-10961): para las guías de ciudad, «ciudad con página» se define por el
 * catálogo —la página existe si responde 200 y tiene al menos un tour activo (`cityHasPage`, REQ-091)—, no por el
 * sitemap. Antes el agente de guías solo veía ciudades del sitemap y el validador rechazaba las demás; una ciudad que
 * salía del sitemap por la regla de indexación (REQ-1200/1201: sin guía y solo con tours de FREETOUR) no podía recibir
 * la guía que la devolvería. La regla de indexación no cambia: la ciudad vuelve al sitemap cuando su guía exista.
 * REQ-10965 (PO, 30-11-2026): cada ciudad trae además `providerIds` (proveedores distintos de «freetour» con tours
 * activos; un tour sin providerId cuenta como freetour, el mismo criterio del sitio) y el agente da prioridad a las
 * ciudades con al menos uno. Solo para el agente: nada de lo que ve el cliente cambia y el origen de FREETOUR sigue
 * oculto. Sin netos, comisiones ni precios.
 * Puro: sin D1, sin fetch.
 */
import { cityHasPage } from "./indexing";

export interface CityPage {
  /** «pais/ciudad» (misma llave que las guías). */
  key: string;
  /** `/destinos/<pais>/<ciudad>`. */
  path: string;
  /** Tours activos de la ciudad en el catálogo (todos los proveedores, FREETOUR incluido). */
  tours: number;
  /** Si hoy está indexada (solo informativo: una ciudad con página puede recibir guía esté o no indexada). */
  indexed: boolean;
  /** REQ-10965: proveedores distintos de «freetour» con tours activos en la ciudad (ids, sin repetir, en orden alfabético). */
  providerIds: string[];
}

/** REQ-10965: lo mínimo de un tour para saber su proveedor (sin providerId = freetour, como en el sitio). */
interface TourLite { providerId?: string | null }
/** REQ-10965: listas de tours del nodo de ciudad (opcionales: el árbol anterior no las traía). */
interface CityTours { freeTours?: readonly TourLite[]; paidTours?: readonly TourLite[]; transportTrips?: readonly TourLite[] }
interface CityLite extends CityTours { slug: string; href: string; activeTours: number; indexed: boolean }
interface CountryLite { slug: string; cities: readonly CityLite[] }

const PATH = /^\/destinos\/([a-z]{2})\/([a-z0-9-]+)$/;
const FREETOUR = "freetour";
const PROVIDER_ID = /^[a-z0-9_-]+$/;

/** REQ-10965: proveedores distintos de «freetour» entre los tours del catálogo de la ciudad (los viajes propios no llevan providerId y no cuentan). */
// REQ-10965
export function cityProviderIds(city: CityTours): string[] {
  const ids = new Set<string>();
  for (const t of [...(city.freeTours ?? []), ...(city.paidTours ?? []), ...(city.transportTrips ?? [])]) {
    const id = t.providerId?.trim() || FREETOUR;
    if (id !== FREETOUR) ids.add(id);
  }
  return [...ids].sort();
}

/** Ciudades con página del árbol de destinos, en el orden del árbol. */
// REQ-10963
export function cityPagesFromTree(tree: readonly CountryLite[]): CityPage[] {
  return tree.flatMap((c) => c.cities.filter((ci) => cityHasPage(ci.activeTours)).map((ci) => ({ key: `${c.slug}/${ci.slug}`, path: ci.href, tours: ci.activeTours, indexed: ci.indexed, providerIds: cityProviderIds(ci) /* REQ-10965 */ })));
}

/** Lo que devuelve el sitio, fila por fila; una fila mala se descarta (regla 8 del blindaje). */
// REQ-10963
export function parseCityPages(raw: unknown): CityPage[] {
  if (!Array.isArray(raw)) return [];
  const out: CityPage[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const { key, path, tours, indexed, providerIds } = r as Record<string, unknown>;
    if (typeof key !== "string" || !/^[a-z]{2}\/[a-z0-9-]+$/.test(key)) continue;
    if (typeof path !== "string" || !PATH.test(path)) continue;
    if (typeof tours !== "number" || !Number.isFinite(tours) || tours < 0) continue;
    // REQ-10965: sin el campo o mal formado → sin proveedores distintos de FREETOUR (la respuesta anterior sigue valiendo).
    const providers = Array.isArray(providerIds) ? [...new Set(providerIds.filter((p): p is string => typeof p === "string" && PROVIDER_ID.test(p) && p !== FREETOUR))].sort() : [];
    out.push({ key, path, tours, indexed: indexed === true, providerIds: providers });
  }
  return out;
}

/** Orden por experiencias: tours activos del catálogo, de más a menos; empate por llave. */
// REQ-10963
export function citiesByTours(pages: readonly CityPage[]): string[] {
  return [...pages].sort((a, b) => b.tours - a.tours || a.key.localeCompare(b.key)).map((p) => p.key);
}

/** Ciudades del calendario del blog (solo las entradas cuyo catálogo es una ciudad), en su orden, sin repetir. */
// REQ-10963
export function calendarCities(calendar: readonly { catalog: string }[]): string[] {
  const out: string[] = [];
  for (const c of calendar) {
    const m = PATH.exec(c.catalog.split(/[?#]/)[0]);
    if (!m) continue;
    const key = `${m[1]}/${m[2]}`;
    if (!out.includes(key)) out.push(key);
  }
  return out;
}

/** REQ-10965: primero las ciudades con al menos un proveedor distinto de FREETOUR, luego las demás; dentro de cada grupo, el orden que ya traían. */
// REQ-10965
export function prioritizeOtherProviders(keys: readonly string[], pages: readonly CityPage[]): string[] {
  const withOthers = new Set(pages.filter((p) => p.providerIds.length > 0).map((p) => p.key));
  return [...keys.filter((k) => withOthers.has(k)), ...keys.filter((k) => !withOthers.has(k))];
}

/**
 * REQ-11115 (PO, 5-12-2026): la misma prioridad de REQ-10965, vista desde el validador. Ciudades con al menos un proveedor
 * distinto de FREETOUR que todavía no tienen guía ni vienen en la entrada (`covered`), en el orden del catálogo.
 */
export function pendingPriorityCities(pages: readonly CityPage[], covered: ReadonlySet<string>): string[] {
  return pages.filter((p) => p.providerIds.length > 0 && !covered.has(p.key)).map((p) => p.key);
}

// REQ-11115: la guía de una ciudad sin proveedores distintos de FREETOUR espera a que esas ciudades tengan la suya.
export function priorityProblem(key: string, pages: readonly CityPage[], covered: ReadonlySet<string>): string | null {
  if (pages.find((p) => p.key === key)?.providerIds.length) return null;
  const pending = pendingPriorityCities(pages, covered);
  if (!pending.length) return null;
  const shown = pending.slice(0, 5).join(", ");
  return `primero van las ciudades con proveedores distintos de FREETOUR que aún no tienen guía (${pending.length}: ${shown}${pending.length > 5 ? ", …" : ""}); usa las de \`guias-tema.ts\` (REQ-10965, REQ-11115)`;
}
