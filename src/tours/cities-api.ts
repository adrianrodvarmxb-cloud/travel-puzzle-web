/**
 * REQ-11285: ciudades de un país desde la API de FREETOUR para el filtro de /tours. Raíz de I/O: recibe por parámetro
 * la lista de países del catálogo, el cliente de FREETOUR y la caché compartida. Un país fuera del catálogo o un id
 * inválido no llega a FREETOUR; la respuesta se guarda por país (no por idioma) para no repetir la llamada.
 */
import { citiesForLanguage, parseCitiesApiInput, type ApiCityRow } from "./lib/cities-api";

export interface CitiesApiDeps {
  knownCountryIds(): Promise<number[]>;
  fetchCities(countryId: number): Promise<{ data: ApiCityRow[] }>;
  cache<T>(key: string, load: () => Promise<T>): Promise<T>;
}

// REQ-11285
export async function loadCitiesFromApi(countryId: number, language: string, d: CitiesApiDeps): Promise<{ id: number; name: string }[]> {
  const input = parseCitiesApiInput(countryId, language);
  if (!input) return [];
  if (!(await d.knownCountryIds()).includes(input.countryId)) return [];
  const rows = await d.cache(`cities-api:${input.countryId}`, async () => (await d.fetchCities(input.countryId)).data.map((c) => ({ id: c.id, title: c.title })));
  return citiesForLanguage(rows, input.language);
}
