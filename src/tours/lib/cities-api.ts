/**
 * REQ-11285 (revisión de seguridad 11-12-2026, OWASP A04/A10): entrada de `fetchCitiesFromAPI`, la acción pública de
 * servidor que pide a FREETOUR las ciudades de un país con las credenciales de Travel Puzzle. Puro: sin I/O.
 * - El id de país es un entero positivo (antes llegaba tal cual a la URL `/cities/{id}`: «1/../booking/7» apuntaba a otra ruta).
 * - El idioma se toma de la lista del sitio; uno desconocido cae en inglés, como el `title.en` de siempre.
 */
import type { SupportedLanguage } from "@/types";

const LANGS: readonly SupportedLanguage[] = ["en", "es", "pt", "de", "fr", "it"];
const MAX_COUNTRY_ID = 1_000_000;

export interface CitiesApiInput { countryId: number; language: SupportedLanguage }
export interface ApiCityRow { id: number; title: Record<string, string> }

// REQ-11285
export function parseCitiesApiInput(countryId: unknown, language: unknown): CitiesApiInput | null {
  if (typeof countryId !== "number" || !Number.isInteger(countryId) || countryId <= 0 || countryId >= MAX_COUNTRY_ID) return null;
  const lang = LANGS.find((l) => l === language) ?? "en";
  return { countryId, language: lang };
}

// REQ-11285: mismo formato que antes ({ id, name } con el nombre del idioma o el inglés).
export function citiesForLanguage(rows: ApiCityRow[], language: SupportedLanguage): { id: number; name: string }[] {
  return rows.map((c) => ({ id: c.id, name: (Object.prototype.hasOwnProperty.call(c.title ?? {}, language) ? c.title[language] : "") || c.title?.en }));
}
