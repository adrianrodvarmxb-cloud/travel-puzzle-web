/**
 * REQ-584: viajes cuya ficha canónica es /viajes/{destino}/{slug} (su ciudad no tiene ficha bajo /destinos, así
 * que el middleware no los redirige). Puro. Los que viven bajo /destinos ya salen en sitemap-tours-{pais}.xml.
 */
import { tripPath } from "@/trips/lib/public";
import type { SupportedLanguage } from "@/types";

export interface ViajeRow { id: string; slug: string; kind?: string; countries: string[]; updatedAt: string; titleEn?: string | null }

// REQ-12000: español siempre; inglés solo con título en inglés (misma regla que las fichas de /destinos).
export const viajeLangs = (t: { titleEn?: string | null }): SupportedLanguage[] => (t.titleEn?.trim() ? ["es", "en"] : ["es"]);

// REQ-584
export function viajesSitemapTrips(rows: ViajeRow[], placedIds: Set<string>, visible: (kind: string) => boolean, locales = false): { path: string; updatedAt: string; langs?: SupportedLanguage[] }[] {
  return rows
    .filter((r) => r.slug && !placedIds.has(r.id) && visible(r.kind ?? ""))
    .map((r) => ({ path: tripPath(r), updatedAt: r.updatedAt, ...(locales ? { langs: viajeLangs(r) } : {}) }))
    .sort((a, b) => a.path.localeCompare(b.path));
}
