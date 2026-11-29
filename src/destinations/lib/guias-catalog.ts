/**
 * REQ-10963 (decisión A del PO, 29-11-2026, REQ-10961): para las guías de ciudad, «ciudad con página» se define por el
 * catálogo —la página existe si responde 200 y tiene al menos un tour activo (`cityHasPage`, REQ-091)—, no por el
 * sitemap. Antes el agente de guías solo veía ciudades del sitemap y el validador rechazaba las demás; una ciudad que
 * salía del sitemap por la regla de indexación (REQ-1200/1201: sin guía y solo con tours de FREETOUR) no podía recibir
 * la guía que la devolvería. La regla de indexación no cambia: la ciudad vuelve al sitemap cuando su guía exista.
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
}

interface CityLite { slug: string; href: string; activeTours: number; indexed: boolean }
interface CountryLite { slug: string; cities: readonly CityLite[] }

const PATH = /^\/destinos\/([a-z]{2})\/([a-z0-9-]+)$/;

/** Ciudades con página del árbol de destinos, en el orden del árbol. */
// REQ-10963
export function cityPagesFromTree(tree: readonly CountryLite[]): CityPage[] {
  return tree.flatMap((c) => c.cities.filter((ci) => cityHasPage(ci.activeTours)).map((ci) => ({ key: `${c.slug}/${ci.slug}`, path: ci.href, tours: ci.activeTours, indexed: ci.indexed })));
}

/** Lo que devuelve el sitio, fila por fila; una fila mala se descarta (regla 8 del blindaje). */
// REQ-10963
export function parseCityPages(raw: unknown): CityPage[] {
  if (!Array.isArray(raw)) return [];
  const out: CityPage[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const { key, path, tours, indexed } = r as Record<string, unknown>;
    if (typeof key !== "string" || !/^[a-z]{2}\/[a-z0-9-]+$/.test(key)) continue;
    if (typeof path !== "string" || !PATH.test(path)) continue;
    if (typeof tours !== "number" || !Number.isFinite(tours) || tours < 0) continue;
    out.push({ key, path, tours, indexed: indexed === true });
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
