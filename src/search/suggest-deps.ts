/** REQ-290…292: dependencias reales del autocompletado (catálogo en memoria + nombres y títulos de D1 por id). */
import { getD1, getPrisma } from "@/lib/prisma";
import { loadDbAliases, type D1Read } from "./db-aliases";
import { loadCatalog } from "@/catalog/snapshot";
import { soloProveedoresVisibles } from "@/catalog/lib/provider-visibility";
import { loadTripCards } from "@/trips/public-load";
import { palabrasDeBus } from "./lib/bus-turistico";
import { palabrasConocidas } from "./palabras";
import type { SuggestDeps } from "./suggest";
import type { SupportedLanguage } from "@/types";
import { getDestinations, getDestinationsIn } from "@/destinations/server";
import { localeUrlsEnabled } from "@/i18n/lib/flags";
import { localizePath } from "@/i18n/lib/path";
import { etiquetaAtraccion, sugerirAtracciones } from "./lib/pagina-destino";
import { atraccionCopy } from "@/destinations/lib/atracciones";
import { guiasDe } from "./guias";
import { sugerirGuias } from "./lib/guias";

export const LANGUAGES = new Set(["es", "en", "pt", "de", "fr", "it"]);
export const pickLanguage = (v: string | null | undefined) => (v && LANGUAGES.has(v) ? v : "es");

export function suggestDeps(): SuggestDeps {
  const db = getPrisma();
  return {
    // REQ-12267: el candado de proveedor también vale en sugerencias y cero resultados.
    loadCatalog: async (language) => (await loadCatalog(language)).filter(soloProveedoresVisibles(process.env as Record<string, string | undefined>)),
    // REQ-1615: viajes propios y de agencia publicados (el transporte, en su grupo); vacío con OWN_TOURS_ENABLED apagado.
    loadTrips: async (language) => (await loadTripCards(language)).map((t) => ({ id: t.id, title: t.title, path: t.path, countries: t.countries, cities: t.cities, places: t.places, transporte: t.kind === "transporte", otras: palabrasDeBus(t) })), // REQ-11826
    loadWords: palabrasConocidas, // REQ-11825
    // REQ-11759: el árbol de destinos ya está en caché; no suma consultas por tecla.
    loadPages: async (language, q) => {
      const lang = pickLanguage(language) as SupportedLanguage;
      const [es, tree] = await Promise.all([getDestinations(), getDestinationsIn(lang)]);
      const url = (href: string) => (localeUrlsEnabled(process.env as Record<string, string | undefined>) ? localizePath(href, lang) : href);
      const paises = new Map(tree.map((c) => [c.id, c.name] as const));
      const nombres = new Map(tree.flatMap((c) => c.cities.map((ci) => [ci.href, ci.name] as const)));
      const hrefs = new Map<string, { href: string; donde: string | null; count: number; nombre?: string }>(es.flatMap((c) => [[`pais:${c.id}`, { href: url(c.href), donde: null as string | null, count: c.cities.reduce((n, ci) => n + ci.activeTours, 0) }] as const, ...c.cities.map((ci) => [`ciudad:${ci.id}`, { href: url(ci.href), donde: paises.get(c.id) ?? c.name, count: ci.activeTours, nombre: nombres.get(ci.href) ?? ci.name }] as const)]));
      return {
        hrefs,
        attractions: sugerirAtracciones([es, tree], q).map((a) => {
          const ciudad = nombres.get(a.city.href) ?? a.city.name;
          const actividad = !!a.atraccion.actividad;
          return { actividad, label: actividad ? atraccionCopy(a, lang, ciudad).h1 : etiquetaAtraccion(a, lang, ciudad), href: url(a.href), count: a.tours.length };
        }),
      };
    },
    loadGuides: async (language, q) => { const lang = pickLanguage(language) as SupportedLanguage; return sugerirGuias(guiasDe(lang), q).map((g) => ({ ...g, href: localeUrlsEnabled(process.env as Record<string, string | undefined>) ? localizePath(g.href, lang) : g.href })); }, // REQ-11820
    cityTranslations: (ids) => db.city.findMany({ where: { id: { in: ids } }, select: { id: true, translations: true } }),
    countryTranslations: (ids) => db.country.findMany({ where: { id: { in: ids } }, select: { id: true, translations: true } }),
    tourTitles: (ids, language) => db.tourTranslation.findMany({ where: { tourId: { in: ids }, language: { in: [language, "en"] } }, select: { tourId: true, language: true, title: true } }),
    dbAliases: () => loadDbAliases(() => getD1() as unknown as D1Read),
    env: { SEARCH_SUGGEST_ENABLED: process.env.SEARCH_SUGGEST_ENABLED, SEARCH_V2_ENABLED: process.env.SEARCH_V2_ENABLED, SEARCH_FUZZY_ENABLED: process.env.SEARCH_FUZZY_ENABLED, ORDEN_NO_FREETOUR_PRIMERO: process.env.ORDEN_NO_FREETOUR_PRIMERO /* REQ-11820: faltaba y los free tours salían primero */ },
  };
}
