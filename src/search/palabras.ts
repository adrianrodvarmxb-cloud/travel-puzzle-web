/** REQ-11825: palabras conocidas que no están en los tours del catálogo (viajes, atracciones, actividades y guías): no son erratas. */
import { ATRACCIONES } from "@/destinations/lib/atracciones-lista";
import { loadTripCards } from "@/trips/public-load";
import { guiasDe } from "./guias";
import { searchTokens } from "./lib/words";

// REQ-11825
export async function palabrasConocidas(language: string): Promise<Set<string>> {
  const viajes = await loadTripCards(language); // ya en caché
  return new Set([
    ...viajes.map((t) => [t.title, t.summary, t.places, ...t.cities].join(" ")),
    ...ATRACCIONES.map((a) => `${a.es} ${a.en}`),
    ...guiasDe(language).map((g) => `${g.label} ${g.terminos}`),
  ].flatMap(searchTokens));
}
