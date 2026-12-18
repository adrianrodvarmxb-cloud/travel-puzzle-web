/**
 * REQ-11427 REQ-11528: lee de D1 los textos de las tarjetas de una ciudad en el idioma de la página (pt, fr, it, de) y los
 * aplica con la lógica pura de lib/city-texts.ts. Recibe la base por parámetro. Si la lectura falla, la ciudad sale
 * como hoy (título en inglés o español): la página nunca se cae por esto.
 */
import type { D1Read } from "./repository";
import type { CityNode } from "./lib/catalog";
import { cityTripIds, cityWithTexts, needsCityTexts, type TourTextRow, type TripTextRow } from "./lib/city-texts";

/** D1 admite hasta 100 parámetros por consulta. */
const CHUNK = 90;
const chunks = <T,>(xs: T[], n: number): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const json = (v: unknown): unknown => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return null; } };

// REQ-11427 REQ-11528
export async function loadCityTexts(db: D1Read, city: CityNode, lang: string): Promise<{ tours: TourTextRow[]; trips: TripTextRow[] }> {
  const all = async (sql: string, ...params: unknown[]) => (await db.prepare(sql).bind(...params).all()).results;
  // Por ciudad (un solo parámetro): todas las tarjetas de catálogo de la ciudad comparten cityId.
  const tours = (await all(
    `SELECT tt."tourId" AS "tourId", tt."language" AS "language", tt."title" AS "title" FROM "TourTranslation" tt JOIN "Tour" t ON t."id" = tt."tourId" WHERE t."cityId" = ? AND tt."language" IN (?, 'es')`,
    city.id, lang,
  )).map((r) => ({ tourId: String(r.tourId), language: String(r.language), title: (r.title as string | null) ?? null }));
  const ids = cityTripIds(city);
  const trips: TripTextRow[] = [];
  for (const part of chunks(ids, CHUNK)) {
    const rows = await all(`SELECT "id", "titleEs", "summaryEs", "translations" FROM "Trip" WHERE "id" IN (${part.map(() => "?").join(", ")})`, ...part);
    for (const r of rows) trips.push({ id: String(r.id), titleEs: String(r.titleEs ?? ""), summaryEs: (r.summaryEs as string | null) ?? null, translations: json(r.translations) });
  }
  return { tours, trips };
}

// REQ-11427 REQ-11528
export async function cityInLanguage(db: () => D1Read, city: CityNode, lang: string): Promise<CityNode> {
  if (!needsCityTexts(lang)) return city;
  try {
    return cityWithTexts(city, lang, await loadCityTexts(db(), city, lang));
  } catch (error) {
    console.error("[destinos] textos de la ciudad en", lang, "sin cargar:", (error as Error).message);
    return city;
  }
}
