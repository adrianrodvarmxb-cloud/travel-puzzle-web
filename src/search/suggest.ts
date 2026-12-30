/**
 * REQ-290…292: autocompletado y recuperación de cero resultados (I/O). Tras SEARCH_SUGGEST_ENABLED (apagado).
 * Recibe sus dependencias por parámetro (DIP): las rutas /api/search/* le pasan el catálogo y los nombres reales.
 * Nombres y títulos se validan con Zod; un registro malo se descarta y se registra, no tumba la respuesta.
 */
import { nombreCiudad } from "@/destinations/lib/ciudad-nombre"; // REQ-12336
import { tituloSinGratuito } from "@/tours/lib/titulo-free-tour";
import { isOrdenNoFreetourPrimero } from "@/tours/lib/orden-origen"; // REQ-11116
import { z } from "zod";
import type { CatalogEntry } from "@/catalog/lib/query";
import { groupLabel } from "@/tours/lib/extra-filters";
import { suggestTrips, type TripSuggestEntry } from "./lib/suggest";
import { isSearchV2 } from "./lib/fts-query";
import { MAX_ITEMS_DESKTOP, MAX_TOURS, cleanQuery, planRecovery, planSuggestions, repartir, type DestinationHit } from "./lib/suggest";
import { categoryHref, searchHref, suggestCopy, tourCount, tourHref, whatsappHref } from "./lib/suggest-copy";
import { isSearchFuzzy, resolverBusqueda } from "./fuzzy";
import type { FuzzyResult } from "./lib/fuzzy";
import { fold } from "./lib/normalize";
import { pideBus } from "./lib/bus-turistico";

/** Interruptor SEARCH_SUGGEST_ENABLED (apagado por defecto). */
export const isSearchSuggest = (v: string | undefined) => v === "true";

export interface SuggestEnv { SEARCH_SUGGEST_ENABLED?: string; SEARCH_V2_ENABLED?: string; SEARCH_FUZZY_ENABLED?: string; /** REQ-11116 */ ORDEN_NO_FREETOUR_PRIMERO?: string }
export interface SuggestDeps {
  loadCatalog(language: string): Promise<CatalogEntry[]>;
  /** REQ-1615: viajes propios y de agencia publicados (opcional; sin él, el autocompletado no los sugiere). */
  loadTrips?(language: string): Promise<TripSuggestEntry[]>;
  /** REQ-11759: página de cada ciudad y país (`ciudad:id`, `pais:id`) y atracciones que coinciden; opcional: sin él, el listado filtrado. */
  loadPages?(language: string, q: string): Promise<SuggestPages>;
  /** REQ-11820: guías de país, de ciudad y artículos que coinciden (opcional). */
  loadGuides?(language: string, q: string): Promise<{ label: string; href: string }[]>;
  /** REQ-11825: palabras de viajes, atracciones y guías, para no tomarlas por erratas (opcional). */
  loadWords?(language: string): Promise<ReadonlySet<string>>;
  /** traducciones crudas (JSON de City/Country/TourTranslation), por id */
  cityTranslations(ids: number[]): Promise<{ id: number; translations: unknown }[]>;
  countryTranslations(ids: number[]): Promise<{ id: number; translations: unknown }[]>;
  tourTitles(ids: string[], language: string): Promise<{ tourId: string; language: string; title: unknown }[]>;
  /** REQ-354: filas de destino_alias (vacío si la tabla no existe) */
  dbAliases?(): Promise<readonly unknown[]>;
  env: SuggestEnv;
}

export interface SuggestPages { hrefs: Map<string, { href: string; count: number; /** país de la ciudad: hay varias Cartagenas y Córdobas (UX-84) */ donde?: string | null; /** REQ-11820: nombre de la ciudad, para decir de dónde es cada tour */ nombre?: string }>; attractions: { label: string; href: string; count: number; actividad?: boolean }[] }
export type SuggestGroup = "didYouMean" | "destination" | "attraction" | "activity" | "tour" | "category" | "transport" | "guide" | /** «Ver todos los resultados» (REQ-11820) */ "all";
export interface SuggestItem { group: SuggestGroup; label: string; href: string; hint?: string }
export interface SuggestResponse { q: string; corrected: boolean; correctedLabel: string | null; items: SuggestItem[] }
export interface RecoverResponse {
  q: string; autoApply: string | null;
  didYouMean: SuggestItem[];
  alternatives: { query: string; href: string; total: number; hint: string; tours: SuggestItem[] }[];
  popular: SuggestItem[]; categories: SuggestItem[]; whatsapp: string;
}

const Translations = z.record(z.string(), z.string());
function pickName(raw: unknown, language: string): string | null {
  let v: unknown = raw;
  if (typeof v === "string") { try { v = JSON.parse(v); } catch { return null; } }
  const t = Translations.safeParse(v);
  if (!t.success) return null;
  const name = t.data[language] || t.data.es || t.data.en || Object.values(t.data)[0];
  return name && name.trim() ? name.trim() : null;
}

async function labelsFor(deps: SuggestDeps, hits: DestinationHit[], language: string): Promise<Map<string, string>> {
  const cities = [...new Set(hits.filter((h) => h.kind === "city").map((h) => h.id))];
  const countries = [...new Set(hits.filter((h) => h.kind === "country").map((h) => h.id))];
  const [cs, ks] = await Promise.all([cities.length ? deps.cityTranslations(cities) : [], countries.length ? deps.countryTranslations(countries) : []]);
  const out = new Map<string, string>();
  let bad = 0;
  for (const r of cs) { const n = pickName(r.translations, language); if (n) out.set(`city:${r.id}`, nombreCiudad(n, r.id)); else bad++; }
  for (const r of ks) { const n = pickName(r.translations, language); if (n) out.set(`country:${r.id}`, n); else bad++; }
  if (bad) console.error(`[busqueda] ${bad} nombre(s) de destino inválido(s) descartado(s)`);
  return out;
}

async function titlesFor(deps: SuggestDeps, ids: string[], language: string): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const rows = await deps.tourTitles(ids, language);
  const out = new Map<string, string>();
  for (const r of rows) {
    const t = z.string().min(1).max(300).safeParse(r.title);
    if (!t.success) continue;
    if (r.language === language || !out.has(r.tourId)) out.set(r.tourId, tituloSinGratuito(t.data)); // REQ-11573
  }
  return out;
}

async function resolve(deps: SuggestDeps, entries: CatalogEntry[], q: string, language: string): Promise<FuzzyResult> {
  const on = isSearchV2(deps.env.SEARCH_V2_ENABLED) && isSearchFuzzy(deps.env.SEARCH_FUZZY_ENABLED);
  const rows = on && deps.dbAliases ? await deps.dbAliases() : undefined;
  return (await resolverBusqueda(entries, q, on, rows, async () => (await deps.loadWords?.(language)) ?? new Set())) ?? { text: q, changes: [], suggestions: [] };
}

const destItem = (group: SuggestGroup, h: DestinationHit, labels: Map<string, string>, language: string, pages?: SuggestPages): SuggestItem | null => {
  const label = labels.get(`${h.kind}:${h.id}`);
  const page = pages?.hrefs.get(`${h.kind === "city" ? "ciudad" : "pais"}:${h.id}`); // REQ-11759: enlace y conteo de su página (tours y viajes)
  return label ? { group, label, href: page?.href ?? searchHref(label), hint: [page?.donde, tourCount(suggestCopy(language), page?.count ?? h.count)].filter(Boolean).join(" · ") } : null;
};

// REQ-290 REQ-291
export async function suggestFor(deps: SuggestDeps, rawQ: string | null, language: string): Promise<SuggestResponse | null> {
  if (!isSearchSuggest(deps.env.SEARCH_SUGGEST_ENABLED)) return null;
  const q = cleanQuery(rawQ);
  if (!q) return { q: (rawQ ?? "").slice(0, 80) /* REQ-12264 */, corrected: false, correctedLabel: null, items: [] };
  const entries = await deps.loadCatalog(language);
  const resolved = await resolve(deps, entries, q, language);
  const plan = planSuggestions(entries, resolved, isSearchV2(deps.env.SEARCH_V2_ENABLED), isOrdenNoFreetourPrimero(deps.env)); // REQ-11116
  // REQ-1615: los viajes de agencia también se sugieren (catálogo único, REQ-1605); si fallan, no tumban el resto.
  const [labels, titles, trips, pages, guides] = await Promise.all([
    labelsFor(deps, [...plan.didYouMean, ...plan.destinations], language),
    titlesFor(deps, plan.tourIds, language),
    deps.loadTrips ? deps.loadTrips(language).catch((error) => { console.error("[suggest] sin viajes:", error); return [] as TripSuggestEntry[]; }) : Promise.resolve([] as TripSuggestEntry[]),
    deps.loadPages ? deps.loadPages(language, plan.text).catch((error) => { console.error("[suggest] sin páginas de destino:", error); return undefined; }) : undefined, // REQ-11759
    deps.loadGuides ? deps.loadGuides(language, plan.text).catch((error) => { console.error("[suggest] sin guías:", error); return []; }) : [], // REQ-11820
  ]);
  // REQ-11820 (UX-84): el tour dice de dónde es, salvo que su título ya lo diga.
  const donde = (label: string, sitio?: string) => (sitio && !fold(label).includes(fold(sitio)) ? { hint: sitio } : {});
  const ciudadDe = new Map(entries.filter((e) => plan.tourIds.includes(e.id)).map((e) => [e.id, pages?.hrefs.get(`ciudad:${e.cityId}`)?.nombre]));
  const lugar = (actividad: boolean) => (pages?.attractions ?? []).filter((a) => !!a.actividad === actividad).map((a): SuggestItem => ({ group: actividad ? "activity" : "attraction", label: a.label, href: a.href, hint: tourCount(suggestCopy(language), a.count) }));
  // REQ-11826: el autobús turístico va en su grupo (REQ-172); si es lo que se pidió, antes que los tours.
  const transporte = suggestTrips(trips.filter((t) => t.transporte), plan.text, MAX_TOURS).map((t): SuggestItem => ({ group: "transport", label: t.title, href: t.path, ...donde(t.title, t.cities[0]) }));
  // REQ-11820 (docs/guia-ux-ui-referentes.md, UX-80…86): de lo general a lo particular y las guías al final; máx. 10 sin perder grupos.
  const items: SuggestItem[] = repartir([
    ...plan.didYouMean.map((h) => destItem("didYouMean", h, labels, language, pages)),
    ...plan.destinations.map((h) => destItem("destination", h, labels, language, pages)),
    ...lugar(false), // REQ-11759
    ...lugar(true),
    ...plan.categories.map((c): SuggestItem => ({ group: "category", label: groupLabel(c.id, language), href: categoryHref(c.id), hint: tourCount(suggestCopy(language), c.count) })),
    ...(pideBus(plan.text) ? transporte : []),
    ...suggestTrips(trips.filter((t) => !t.transporte), plan.text).map((t): SuggestItem => ({ group: "tour", label: t.title, href: t.path, ...donde(t.title, t.places) })), // REQ-1615; REQ-11218: con costo primero; REQ-11820: un solo grupo
    ...plan.tourIds.map((id): SuggestItem | null => (titles.has(id) ? { group: "tour", label: titles.get(id)!, href: tourHref(id), ...donde(titles.get(id)!, ciudadDe.get(id)) } : null)),
    ...(pideBus(plan.text) ? [] : transporte),
    ...guides.map((g): SuggestItem => ({ group: "guide", label: g.label, href: g.href })),
  ].filter((x): x is SuggestItem => !!x), MAX_ITEMS_DESKTOP);
  const first = plan.destinations.find((d) => d.corrected);
  return { q, corrected: plan.corrected, correctedLabel: resolved.changes.some((c) => c.kind === "word") ? plan.text /* REQ-11825 */ : first ? labels.get(`${first.kind}:${first.id}`) ?? null : null, items };
}

// REQ-292
export async function recoverFor(deps: SuggestDeps, rawQ: string | null, language: string): Promise<RecoverResponse | null> {
  if (!isSearchSuggest(deps.env.SEARCH_SUGGEST_ENABLED)) return null;
  const q = (rawQ ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!q) return null;
  const entries = await deps.loadCatalog(language);
  const resolved = await resolve(deps, entries, q, language);
  const plan = planRecovery(entries, resolved, isSearchV2(deps.env.SEARCH_V2_ENABLED), isOrdenNoFreetourPrimero(deps.env)); // REQ-11116
  const tourIds = plan.alternatives.flatMap((a) => a.tourIds);
  const [labels, titles] = await Promise.all([labelsFor(deps, [...plan.didYouMean, ...plan.popular], language), titlesFor(deps, tourIds, language)]);
  const c = suggestCopy(language);
  return {
    q, autoApply: plan.autoApply,
    didYouMean: plan.didYouMean.map((h) => destItem("didYouMean", h, labels, language)).filter((x): x is SuggestItem => !!x),
    alternatives: plan.alternatives.map((a) => ({
      query: a.query, href: searchHref(a.query), total: a.total, hint: tourCount(c, a.total),
      tours: a.tourIds.filter((id) => titles.has(id)).map((id) => ({ group: "tour" as const, label: titles.get(id)!, href: tourHref(id) })),
    })),
    popular: plan.popular.map((h) => destItem("destination", h, labels, language)).filter((x): x is SuggestItem => !!x),
    categories: plan.categories.map((k) => ({ group: "category" as const, label: groupLabel(k.id, language), href: categoryHref(k.id), hint: tourCount(c, k.count) })),
    whatsapp: whatsappHref(language, q),
  };
}
