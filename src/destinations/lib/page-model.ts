/**
 * Modelo de cada página de destinos (Olas 4, 5 y 6): title, H1, canonical, robots, migas, JSON-LD,
 * «Actividades destacadas», FAQ y textos de la ficha. Puro: recibe el árbol de catalog.ts.
 * FREETOUR nunca se menciona al cliente (regla del PO).
 */
import { finalMXN, formatMoney, type FxRates } from "@/trips/lib/money"; // REQ-11211; REQ-11032: precio con el formato de la ficha
import { briefText } from "@/ficha/lib/brief-view"; // REQ-11032
import { cobraElProveedor } from "@/tours/lib/price-label";
import { operatedByFor, tourDescription, tourLabels, tourTitleByFormat } from "@/taxonomy/lib/copy";
import { allTours, type CityNode, type CountryNode, type TourCardModel } from "./catalog";
import { ROUTES } from "./routes";
import { itemListJsonLd } from "@/seo/lib/itemlist";
import { canonicalUrl, featuredActivities } from "@/seo/lib/hub";
import { freeToursCityTitle, hubTitle, tourTitle, fichaDescription, fichaHighlight, capFichaTitle } from "@/seo/lib/titles";
import { breadcrumbJsonLd, faqJsonLd, touristAttractionJsonLd, touristDestinationJsonLd } from "@/seo/lib/jsonld";
import { clip } from "@/seo/lib/meta";
import { PRIMERA_PIEZA_LABEL } from "@/tours/lib/menu";
import { tourHeading, type TourHeading } from "@/tours/lib/title";
import { normalizeProviderTitle } from "@/ficha/lib/title-normalize";
import { primeraPiezaBadge } from "@/tours/lib/badge";
import { eventNotice } from "@/tours/lib/notice";
import { operatedBy } from "@/tours/lib/favorite";
import { operatorInBrief, underTitleOperator } from "@/ficha/lib/operator";
import { cancellationSummary } from "@/ficha/lib/cancellation";
import type { HubGroup } from "@/companions/lib/registry";
import type { SitemapInput } from "@/seo/lib/sitemaps";
import { enBreve, fichaJsonLd, guideLanguagesLabel, nextAvailability, type FichaInput } from "@/seo/lib/ficha-ld";
import { indexableEnrichment, indexableProvider } from "@/seo/lib/enrichment";
import { fichaFacets } from "@/seo/lib/taxonomy-facets";
import { blockFacets, blockLabels, classifyBlock, publishedBlockOnly, taxonomyBlock } from "@/taxonomy/lib/block";
import { cardDuration } from "@/tours/lib/experience-card";
import { freshSummary } from "@/departures/lib/summary";
import type { SupportedLanguage } from "@/types";
import { preguntasPais } from "./preguntas-pais";
import { descripcionPais, tituloPais } from "./titulo-pais";
import { regionDescription, regionH1, regionPath, regionTitle, type Region } from "./regiones"; // REQ-11609
import { continentOf } from "@/home/lib/continents";
import { localeAlternates, localizedUrl } from "@/i18n/lib/alternates";
import { localizePath } from "@/i18n/lib/path";
import { hubCopy } from "./hub-copy";
import { conCostoPrimero, prioridadCosto } from "@/tours/lib/orden-origen"; // REQ-11218
import { PRIMERA_PIEZA_EDITORIAL } from "./primera-pieza-copy"; // REQ-11062
import { cityLangs, countryLangs, HUB_LANGS, tourLangs } from "./locale";
import { fichaIndexable } from "./indexing"; // REQ-11687 REQ-11753
import { atraccionCopy, atraccionLangs, atraccionNombre, atracciones, type AtraccionPagina } from "./atracciones"; // REQ-11579

/** REQ-571: el resumen de salidas solo cuenta si es reciente (misma regla que los filtros, freshSummary). */
const fresh = (syncedAt: string | Date | null | undefined, today: string) =>
  !!syncedAt && freshSummary({ languages: [], dates: [] }, syncedAt instanceof Date ? syncedAt.toISOString() : String(syncedAt), new Date(`${today}T12:00:00Z`)) !== null;

// REQ-102 REQ-832: entrada de los sitemaps a partir del árbol (solo lo publicado; buildSitemaps filtra lo indexable).
// REQ-663 (Gate 3): con `locales` (LOCALE_URLS_ENABLED), cada entrada lleva sus idiomas indexables (misma regla que la página).
export function sitemapInput(tree: CountryNode[], siteUrl: string, o: { locales?: boolean } = {}): SitemapInput {
  const L = <T,>(f: () => T) => (o.locales ? { langs: f() } : {});
  return {
    siteUrl,
    ...(o.locales ? { hubLangs: HUB_LANGS } : {}),
    // REQ-11112: /la-primera-pieza solo entra si su página es indexable (misma regla que su metadata).
    primeraPieza: primeraPiezaPage(tree, siteUrl).meta.index,
    countries: tree.map((c) => ({ slug: c.slug, indexable: c.indexable, ...L(() => countryLangs(c)) })),
    cities: tree.flatMap((c) => c.cities.map((ci) => ({ countrySlug: c.slug, slug: ci.slug, indexable: ci.indexed, guideUpdatedAt: ci.guideUpdatedAt, ...L(() => cityLangs(ci, c)) }))),
    // REQ-11579: solo las que existen hoy (3 o más tours) y se indexan.
    atracciones: atracciones(tree).filter((p) => p.indexed).map((p) => ({ path: p.href, updatedAt: p.tours.map((t) => t.updatedAt).sort().at(-1) ?? null, ...L(() => atraccionLangs(p)) })),
    tours: tree.flatMap((c) =>
      // REQ-832: las fichas de un proveedor sin permiso de indexar (FREETOUR) no van al sitemap en ningún idioma; la ciudad sí.
      // REQ-663: las que quedan llevan sus idiomas indexables.
      // REQ-1349: un viaje listado en varias ciudades entra una sola vez, en su ciudad canónica (la de su href).
      c.cities.flatMap((ci) => allTours(ci).filter((t) => (t.kind === "own" ? t.href.startsWith(`${ci.href}/`) : indexableProvider(t.providerId ?? "freetour"))).map((t) => ({ countrySlug: c.slug, citySlug: ci.slug, slug: t.href.split("/").pop() ?? null, status: "active" as const, contentUpdatedAt: t.updatedAt, ...(!(ci.indexed && c.indexable) && fichaIndexable(t, ci, c) ? { standalone: true } : {}) /* REQ-11687 REQ-11753 */, ...L(() => tourLangs(t, ci, c)) })))
    ),
  };
}

export interface Crumb { name: string; href: string }
export interface PageMeta {
  title: string; description: string; canonical: string; index: boolean;
  /** REQ-660 (Gate 3): hreflang de las versiones indexables + x-default; null = sin hreflang. Solo se pinta con LOCALE_URLS_ENABLED. */
  languages?: Record<string, string> | null;
  /** REQ-664: idioma de la página (og:locale). */
  lang?: SupportedLanguage;
}
export type Featured = ReturnType<typeof featuredActivities>;

const HOME: Crumb = { name: "Inicio", href: "/" };
const DESTINOS: Crumb = { name: "Destinos", href: ROUTES.destinos };
// REQ-665: migas en el idioma de la página (mismos href; LocalizedLink les pone el prefijo).
const homeCrumb = (lang: SupportedLanguage): Crumb => ({ name: hubCopy(lang).home, href: "/" });
const destinosCrumb = (lang: SupportedLanguage): Crumb => ({ name: hubCopy(lang).destinos, href: ROUTES.destinos });
// REQ-660 REQ-661 REQ-662: canonical por idioma y hreflang; el índice de siempre manda además (AND).
function localeMeta(m: { title: string; description: string; index: boolean }, siteUrl: string, path: string, lang: SupportedLanguage, langs: readonly SupportedLanguage[]): PageMeta {
  const a = localeAlternates({ siteUrl, path, lang, langs: m.index ? langs : [] });
  return { ...m, canonical: a.canonical, index: m.index && a.index, languages: a.languages, lang };
}
// REQ-665: «Actividades destacadas» en el idioma de la página (mismos 3 tours).
// LEGACY (REQ-11218, 17-12-2026): orden solo por reseñas; ya no se usa en /destinos ni en el país. Se conserva, reversible.
export function featuredIn(tours: TourCardModel[], lang: SupportedLanguage): Featured {
  const f = featuredActivities(hubTours(tours));
  return f && lang !== "es" ? { ...f, label: hubCopy(lang).featured } : f;
}
// REQ-11218: costo de una tarjeta para el orden «con costo primero».
const costoDe = (t: TourCardModel) => ({ providerId: t.providerId, kind: t.kind, price: t.price, free: t.isFreeTour });
// REQ-11218: lista de la ciudad con lo que tiene costo primero y los free tours al final (cada nivel en su orden).
const cityListaCostoPrimero = (city: CityNode) => conCostoPrimero([...city.freeTours, ...city.paidTours, ...city.ownTrips], costoDe);
/** REQ-11218: «Actividades destacadas» de la ciudad: primero lo con costo (más reseñas primero) y se completa con free tours. */
// REQ-11218
// REQ-11218 (hallazgo SEO 17-12-2026): también /destinos y el país (featuredIn) usan este orden.
function featuredCostoPrimero(city: CityNode, lang: SupportedLanguage): Featured {
  return featuredCostoPrimeroDe(allTours(city), lang);
}
// REQ-11218
function featuredCostoPrimeroDe(tours: TourCardModel[], lang: SupportedLanguage): Featured {
  const conCosto = featuredActivities(hubTours(tours.filter((t) => prioridadCosto(costoDe(t)) < 2)))?.items ?? [];
  const libres = featuredActivities(hubTours(tours.filter((t) => prioridadCosto(costoDe(t)) === 2)))?.items ?? [];
  const items = [...conCosto, ...libres].slice(0, 3);
  if (!items.length) return null;
  return { label: lang === "es" ? "Actividades destacadas" : hubCopy(lang).featured, items };
}
// REQ-666: URLs del marcado en el idioma de la página.
const urlIn = (site: string, href: string, lang: SupportedLanguage) => localizedUrl(site, href, lang);
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

const crumbsLd = (site: string, crumbs: Crumb[], lang: SupportedLanguage = "es") => breadcrumbJsonLd(crumbs.map((c) => ({ name: c.name, url: urlIn(site, c.href, lang) })));
const hubTours = (tours: TourCardModel[]) => tours.map((t) => ({ id: t.id, title: t.title, href: t.href, reviews: t.reviews, rating: t.rating, active: true }));
const list = (xs: string[], and = "y") => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}`);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
// REQ-582: ItemList de lo que lista la página (null si no hay nada; se filtra abajo).
const listLd = (site: string, name: string, items: { title?: string; name?: string; href: string }[], lang: SupportedLanguage = "es") =>
  itemListJsonLd({ siteUrl: site, name, items: items.map((i) => ({ name: i.title ?? i.name ?? "", href: localizePath(i.href, lang) })) });
const present = <T,>(xs: (T | null)[]): T[] => xs.filter((x): x is T => x !== null);

// REQ-088 REQ-099 REQ-100 REQ-101: hub de la colección, free tours agrupados por país.
// REQ-088 (revisión de diseño, 17-12-2026): además, `destacados` (los free tours con más reseñas de todos los países) y
// `paises` (índice con su total, de más a menos), como Civitatis y GYG; la página ya no pinta 6 tarjetas × cada país.
export function primeraPiezaPage(tree: CountryNode[], siteUrl: string, perCountry = 6, destacadosN = 12) {
  const groups = tree
    .map((c) => {
      const free = c.cities.flatMap((ci) => ci.freeTours).sort((a, b) => b.reviews - a.reviews);
      return { country: c.name, href: c.href, indexable: c.indexable, total: free.length, tours: free.slice(0, perCountry) };
    })
    .filter((g) => g.total > 0);
  // REQ-088
  const destacados = tree.flatMap((c) => c.cities.flatMap((ci) => ci.freeTours)).sort((a, b) => b.reviews - a.reviews).slice(0, destacadosN);
  // REQ-088
  const paises = groups.map(({ country, href, total }) => ({ country, href, total })).sort((a, b) => b.total - a.total);
  const crumbs = [HOME, { name: PRIMERA_PIEZA_LABEL, href: ROUTES.primeraPieza }];
  const countries = groups.length;
  // REQ-11112 (H38): mientras muestre alguna tarjeta de un proveedor sin permiso de indexar (FREETOUR; sin proveedor
  // cuenta igual, REQ-831), noindex, follow y fuera del sitemap. Se revierte con el mismo interruptor (PROVIDER_INDEXABLE).
  const showsNonIndexable = [...groups.flatMap((g) => g.tours), ...destacados].some((t) => t.kind !== "own" && !indexableProvider(t.providerId ?? "freetour"));
  return {
    meta: {
      title: hubTitle(PRIMERA_PIEZA_LABEL),
      description: clip(`Free tours con guías locales en ${plural(countries, "país", "países")}: reservas sin pagar y al final le das al guía lo que consideres justo.`),
      canonical: canonicalUrl(siteUrl, ROUTES.primeraPieza),
      index: groups.some((g) => g.indexable) && !showsNonIndexable,
    } satisfies PageMeta,
    h1: PRIMERA_PIEZA_LABEL,
    crumbs,
    featured: featuredActivities(hubTours(destacados)),
    groups,
    destacados,
    paises,
    // REQ-11062: texto propio (qué es, cuánto dar al guía, cómo funciona) y sus preguntas frecuentes con FAQPage.
    editorial: PRIMERA_PIEZA_EDITORIAL,
    jsonLd: present([crumbsLd(siteUrl, crumbs), listLd(siteUrl, PRIMERA_PIEZA_LABEL, destacados /* REQ-088 */), faqJsonLd(PRIMERA_PIEZA_EDITORIAL.faq)]),
  };
}

// REQ-088 REQ-091 REQ-099 REQ-100 REQ-101: hub de los países indexables.
// REQ-665/REQ-660: `tree` ya viene en el idioma de la página (localizeTree); español = igual que antes.
export function destinosPage(tree: CountryNode[], siteUrl: string, lang: SupportedLanguage = "es") {
  const c = hubCopy(lang);
  const shown = tree.filter((x) => x.indexable);
  const crumbs = [homeCrumb(lang), destinosCrumb(lang)];
  const tours = shown.flatMap((x) => x.cities.flatMap(allTours));
  // REQ-11758: en Google se nombran los países con más tours, no los primeros del alfabeto.
  const activos = (x: CountryNode) => x.cities.reduce((n, ci) => n + ci.activeTours, 0);
  const populares = [...shown].sort((a, b) => activos(b) - activos(a)).slice(0, 5);
  return {
    meta: localeMeta({
      title: hubTitle(c.destinosTitle),
      description: clip(c.destinosDescription(shown.length ? list(populares.map((x) => x.name), c.and) : null)),
      index: shown.length > 0,
    }, siteUrl, ROUTES.destinos, lang, HUB_LANGS) satisfies PageMeta,
    h1: c.destinos,
    crumbs,
    featured: featuredCostoPrimeroDe(tours, lang), // REQ-11218
    countries: shown.map((x) => ({ name: x.name, href: x.href, cities: x.cities.length, tours: activos(x) })),
    jsonLd: present([crumbsLd(siteUrl, crumbs, lang), listLd(siteUrl, c.destinos, shown, lang)]),
  };
}

// REQ-088 REQ-091 REQ-099 REQ-100 REQ-101; REQ-660…665: `country` en el idioma de la página.
export function countryPage(country: CountryNode, siteUrl: string, lang: SupportedLanguage = "es") {
  const k = hubCopy(lang);
  const crumbs = [homeCrumb(lang), destinosCrumb(lang), { name: country.name, href: country.href }];
  const faq = preguntasPais(country, lang);
  return {
    meta: localeMeta({
      title: tituloPais(country, lang) ?? hubTitle(country.name), // REQ-11576
      description: clip(descripcionPais(country, lang, list(country.cities.slice(0, 3).map((c) => c.name), k.and), country.cities.length > 3) ?? k.countryDescription(list(country.cities.slice(0, 3).map((c) => c.name), k.and), country.cities.length > 3, country.name)),
      index: country.indexable,
    }, siteUrl, country.href, lang, countryLangs(country)) satisfies PageMeta,
    h1: country.name,
    crumbs,
    featured: featuredCostoPrimeroDe(country.cities.flatMap(allTours), lang), // REQ-11218
    cities: country.cities.map((c) => ({ name: c.name, href: c.href, free: c.freeTours.length, tours: c.paidTours.length + c.ownTrips.length })),
    faq, // REQ-11577
    jsonLd: present([touristDestinationJsonLd({ name: country.name, url: urlIn(siteUrl, country.href, lang), countryCode: country.iso2 }), crumbsLd(siteUrl, crumbs, lang), listLd(siteUrl, k.countryList(country.name), country.cities, lang), faqJsonLd(faq)]),
  };
}

// REQ-100: 3 a 5 preguntas con datos reales de la ciudad (sin prometer lo que no existe).
// REQ-665: las mismas preguntas en el idioma de la página (hub-copy.ts).
export function cityFaq(city: CityNode, lang: SupportedLanguage = "es"): { q: string; a: string }[] {
  const faq = hubCopy(lang).faq(city.name, city.freeTours.length, city.paidTours.length + city.ownTrips.length);
  // REQ-12200: la primera es «¿Qué es un free tour?» solo si la ciudad tiene free tours; va al final.
  return city.freeTours.length ? [...faq.slice(1), faq[0]] : faq;
}

// REQ-088 REQ-089 REQ-099 REQ-100 REQ-101
// REQ-660…665: `country` y `city` en el idioma de la página.
export function cityPage(country: CountryNode, city: CityNode, siteUrl: string, lang: SupportedLanguage = "es") {
  const k = hubCopy(lang);
  const crumbs = [homeCrumb(lang), destinosCrumb(lang), { name: country.name, href: country.href }, { name: city.name, href: city.href }];
  const faq = cityFaq(city, lang);
  const sameAsCountry = fold(city.name) === fold(country.name);
  // REQ-11015 (gate 4 del PO): sin free tours, «Qué hacer en {ciudad}: tours y excursiones | Travel Puzzle».
  const tours = city.paidTours.length + city.ownTrips.length;
  // REQ-11758: con los dos tipos va primero lo que tiene costo; solo con free tours no se prometen excursiones.
  const title = !city.freeTours.length ? k.cityToursTitle(sameAsCountry ? `${city.name}, ${country.name}` : city.name) : tours ? k.mixedCityTitle(city.name) : k.freeToursCityTitle(city.name);
  return {
    meta: localeMeta({
      title,
      description: clip(k.cityDescription(city.freeTours.length, tours, city.name, country.name)),
      index: city.indexed && country.indexable,
    }, siteUrl, city.href, lang, cityLangs(city, country)) satisfies PageMeta,
    h1: city.name,
    crumbs,
    featured: featuredCostoPrimero(city, lang), // REQ-11218
    faq,
    jsonLd: [
      // REQ-11271: @id #destino para el about del Article de la guía.
      touristDestinationJsonLd({ name: `${city.name}, ${country.name}`, url: urlIn(siteUrl, city.href, lang), countryCode: country.iso2, id: `${urlIn(siteUrl, city.href, lang)}#destino` }),
      crumbsLd(siteUrl, crumbs, lang),
      ...[faqJsonLd(faq)].filter((x): x is NonNullable<typeof x> => !!x),
      ...present([listLd(siteUrl, k.cityList(city.name), cityListaCostoPrimero(city) /* REQ-11218 */, lang)]),
    ],
  };
}

export interface TourPageModel {
  meta: PageMeta;
  crumbs: Crumb[];
  heading: TourHeading;
  badge: string | null;
  notice: string[];
  operatedBy: string;
  jsonLd: unknown[];
  /** T5 (REQ-415): etiquetas de formato fuera de la foto; vacío con TAXONOMY_LABELS_ENABLED apagada. */
  labels: string[];
  /** REQ-578: datos clave calculados en el servidor (el HTML inicial los trae sin JS). */
  facts: { duration: string | null; guideLanguages: string | null };
  /** REQ-570: el proveedor permite contenido indexable nuevo. */
  enrichment: boolean;
  /** REQ-577: «En breve» (null en FREETOUR). */
  enBreve: string | null;
  /** REQ-581: tipo principal y etiquetas visibles (vacío en FREETOUR). */
  facets: { tipo: string | null; etiquetas: string[] };
}

/** REQ-571…578: datos de la fila del tour que la ficha ya carga (Prisma). Sin ellos, el proveedor se asume FREETOUR (lo más restrictivo). */
export interface TourDetailFacts {
  providerId?: string | null;
  guideLanguages?: unknown;
  departureDates?: unknown;
  /** Fecha del último sync de salidas: con un resumen viejo no se afirma disponibilidad (REQ-049). */
  departuresSyncedAt?: string | Date | null;
  meetingPoint?: { title?: string | null; address?: string | null; lat?: number | null; lng?: number | null } | null;
  categoryId?: number | null;
  durationMinutes?: number | null;
  /** REQ-12484: precio de la fila de la ficha; manda sobre el del árbol en caché (3 h). */
  price?: { amount: number; currency: string } | null;
  /** REQ-10655: plazo único de cancelación sin cargo de un proveedor por API; null si no se conoce. */
  cancellationHours?: number | null;
  /** REQ-820: galería del tour (portada primero). */
  images?: (string | null | undefined)[] | null;
  /** REQ-11032: resumen del producto («En breve»); su primera oración es el punto destacado de la description. */
  brief?: string | null;
}

const PUNTO_ENCUENTRO_EN_DESCRIPCION = false; // REQ-11032
// REQ-11032: Adri (18-12-2026, tarjeta del PR 1372) eligió «solo arreglar el precio»; reversible. Descripción propia: REQ-11519.
const RESUMEN_PROVEEDOR_EN_DESCRIPCION = false;
const MEETING: Record<string, string> = { es: "Punto de encuentro", en: "Meeting point" };

// REQ-11032: el resumen permitido (briefText: proveedor que se enriquece y sin nombrar al operador); FREETOUR no copia el
// suyo (como «En breve», REQ-10816) y usa su punto de encuentro, que la ficha ya muestra.
function highlightFor(detail: TourDetailFacts | null, provider: string, operator: string | null, lang: string): string | null {
  if (provider !== "freetour" && RESUMEN_PROVEEDOR_EN_DESCRIPCION) {
    const own = fichaHighlight(briefText({ brief: detail?.brief ?? null, provider, operator }));
    if (own) return own;
  }
  // REQ-11032 (preview 17-12): solo FREETOUR; el punto de encuentro de otros proveedores llega en su idioma («Pick up…»).
  // REQ-11032 (preview 18-12): FREETOUR también lo manda en inglés; queda apagado de forma reversible.
  if (provider !== "freetour" || !PUNTO_ENCUENTRO_EN_DESCRIPCION) return null;
  const mp = detail?.meetingPoint?.title?.replace(/\s+/g, " ").trim();
  return mp ? fichaHighlight(`${MEETING[lang] ?? MEETING.en}: ${mp}.`) : null;
}

// REQ-094 REQ-095 REQ-096 REQ-097 REQ-098 REQ-099 REQ-100: ficha bajo /destinos.
// REQ-831: noindex por proveedor (FREETOUR hasta su permiso; REQ-11197: ya lo tiene).
// REQ-570…578, REQ-581: marcado ["Product","TouristTrip"], datos de servidor, «En breve» y facetas según el interruptor del proveedor.
// REQ-10686: con `block` (TAXONOMY_BLOCK_ENABLED) los chips y el marcado leen el mismo bloque único de taxonomía.
export function tourPage({ country, city, tour: rawTour, siteUrl, lang, image, labels = false, detail = null, today = null, block = false, rates = null }: { /** REQ-11211: tipo de cambio para el Offer en pesos finales. */ rates?: FxRates | null; country: CountryNode; city: CityNode; tour: TourCardModel; siteUrl: string; lang: string; image?: string | null; labels?: boolean; detail?: TourDetailFacts | null; today?: string | null; block?: boolean }): TourPageModel {
  const L: SupportedLanguage = (["es", "en", "pt", "fr", "it", "de"] as const).find((x) => x === lang) ?? "es";
  const k = hubCopy(L);
  // REQ-10995 (pedido de ficha D1): el título de Tangol se normaliza aquí también (H1, <title>, migas y marcado), el
  // mismo que arma la ficha única, para que el `name` del marcado sea el H1 (contrato del humo).
  const tangol = (detail?.providerId?.trim() || rawTour.providerId?.trim() || "").toLowerCase() === "tangol" || (detail?.providerId?.trim() || rawTour.providerId?.trim() || "").toLowerCase() === "tangol-partidos"; // REQ-11173: mismo título que la ficha
  // REQ-12484: el árbol de destinos se guarda 3 h; tras un sync el marcado decía un precio y la ficha otro.
  const vivo = !rawTour.isFreeTour && detail?.price && detail.price.amount > 0 ? { price: detail.price.amount, currency: detail.price.currency } : null;
  const tour: TourCardModel = { ...rawTour, ...vivo, ...(tangol ? { title: normalizeProviderTitle(rawTour.title) } : {}) };
  const crumbs = [homeCrumb(L), destinosCrumb(L), { name: country.name, href: country.href }, { name: city.name, href: city.href }, { name: tour.title, href: tour.href }];
  // Dos tours con el mismo título real en la ciudad: el proveedor los distingue (title único, REQ-099).
  const twins = allTours(city).filter((t) => t.id !== tour.id && fold(t.title) === fold(tour.title)).length > 0;
  const shownTitle = twins && tour.provider ? `${tour.title} (${tour.provider})` : tour.title;
  // Sin evento elegido: aviso y insignia del sync de hoy. La ficha los recalcula con el evento en vivo (REQ-095/096).
  const provider = detail?.providerId?.trim() || tour.providerId?.trim() || "freetour";
  // REQ-10655: el «24 h» es la regla de los tours de pago del primer proveedor; un proveedor por API muestra su
  // propio plazo, el mismo de Condiciones, o nada si no se conoce.
  const propia = provider !== "freetour" && !tour.isFreeTour;
  const resumen = propia ? cancellationSummary(detail?.cancellationHours, lang) : null;
  const notice = propia ? (resumen ? [resumen] : []) : eventNotice({ fullPricePerGroup: tour.isFreeTour ? {} : { "1": tour.price }, currency: "EUR", rates: null, lang }).lines;
  // T5 (REQ-415, REQ-416, G-T9): con TAXONOMY_LABELS_ENABLED y formato, el copy y el title dependen del formato.
  const tax = labels && tour.formato ? { formato: tour.formato, guia: tour.guiaEnPersona !== false } : null;
  // REQ-10651: bajo el título no se nombra al operador de un proveedor por API (va en «Opera en destino»).
  const named = underTitleOperator(provider, tour.provider);
  const by = tax ? operatedByFor(named, tax.guia, operatedBy(named, lang)) : operatedBy(named, lang);
  const enrichment = indexableEnrichment(provider);
  const duration = cardDuration({ raw: tour.duration }, lang);
  // REQ-588 (auditoría FREETOUR #212 y PO 22:29): sin enriquecimiento, ni idiomas ni punto de encuentro en el marcado,
  // y el idioma del guía no sale del servidor (la ficha lo pinta en el cliente con data-nosnippet).
  const langs = enrichment ? guideLanguagesLabel(detail?.guideLanguages, lang) : [];
  const clasificable = { id: tour.id, proveedor: provider, categoriaId: detail?.categoryId ?? null, precio: tour.isFreeTour ? 0 : tour.price, durationMinutes: detail?.durationMinutes ?? null, titulo: tour.title };
  // REQ-10686 (bloque único, tras TAXONOMY_BLOCK_ENABLED): un solo bloque para chips y marcado. Con enriquecimiento se
  // clasifica en vivo (como fichaFacets); sin él (FREETOUR), el bloque sale del formato y los atributos publicados y la
  // decisión 10 lo deja en tipo + dos facetas. Apagado: fichaFacets y tourLabels, como hoy.
  // REQ-11197: FREETOUR (ya con enriquecimiento) sigue con su formato publicado (decisión 10); los chips no cambian.
  const bloque = block
    ? enrichment && !publishedBlockOnly(provider)
      ? classifyBlock(clasificable, { lang, decision11: true })
      : taxonomyBlock({ formato: (tour.formato ?? "por-revisar") as "por-revisar", temas: [], atributos: tour.atributos ?? [] }, { proveedor: provider, lang, decision11: true })
    : null;
  // REQ-581: sin enriquecimiento las facetas siguen vacías también con el bloque; los chips sí salen (decisión 10).
  // REQ-11197: FREETOUR ya se enriquece: sus facetas son las de sus chips (tipo + dos, decisión 10).
  const facets = !enrichment ? { tipo: null, etiquetas: [] } : bloque ? blockFacets(bloque) : fichaFacets(clasificable, lang);
  const mp = detail?.meetingPoint?.title?.trim() ? detail.meetingPoint : null;
  // REQ-11211: si lo cobra Stripe (todo, salvo FREETOUR), el Offer y la descripción dicen los pesos finales que se ven y se cobran.
  const finMxn = !tour.isFreeTour && tour.price > 0 && (tour.currency === "USD" || tour.currency === "EUR") && !cobraElProveedor(tour.currency, provider)
    ? finalMXN(tour.price, tour.currency, rates) : null;
  const ficha: FichaInput = {
    provider, lang, url: urlIn(siteUrl, tour.href, L), name: tour.title, images: [image ?? tour.image, ...(detail?.images ?? [])], // REQ-820: fichaImages quita repetidas y deja 4
    operator: tour.provider, operatorInBrief: operatorInBrief(provider), free: tour.isFreeTour, price: tour.isFreeTour ? 0 : finMxn ?? tour.price, currency: finMxn !== null ? "MXN" : tour.currency,
    availability: today && fresh(detail?.departuresSyncedAt, today) ? nextAvailability(detail?.departureDates, today) : null,
    duration, languages: langs, place: `${city.name}, ${country.name}`,
    meetingPoint: mp && enrichment ? { name: mp.title!.trim(), address: mp.address ?? null, lat: mp.lat ?? null, lng: mp.lng ?? null } : null,
    tipo: facets.tipo, etiquetas: facets.etiquetas,
  };
  // REQ-665/REQ-667: title y description en el idioma de la ruta. Con TAXONOMY_LABELS_ENABLED (solo español hoy) aplica solo en es.
  const meta = localeMeta({
    // REQ-11141: tope de 60 en todo idioma y proveedor.
    title: capFichaTitle((tax && L === "es" && tourTitleByFormat({ title: shownTitle, city: city.name, isFreeTour: tour.isFreeTour, formato: tax.formato })) || (L === "es" ? tourTitle({ title: shownTitle, city: city.name, isFreeTour: tour.isFreeTour }) : k.tourTitle(shownTitle, city.name, tour.isFreeTour))),
    // REQ-11032: con duración y precio (el precio en texto fijo del servidor, sin Intl).
    // REQ-11032 (hallazgo SEO 17-12): punto destacado propio y precio con el formato que se ve en la ficha.
    description: fichaDescription(tax && L === "es" ? tourDescription({ formato: tax.formato, guiaEnPersona: tax.guia, isFreeTour: tour.isFreeTour, city: city.name, notice: notice[0] ?? null }) : k.tourDescription(tour.isFreeTour, city.name, notice[0] ?? null), { duration, highlight: highlightFor(detail, provider, tour.provider, L), price: !tour.isFreeTour && tour.price > 0 && tour.currency ? `${L === "es" ? "Desde" : "From"} ${finMxn !== null ? formatMoney(finMxn, "MXN", L) : tour.currency === "MXN" ? formatMoney(tour.price, "MXN", L) : `${tour.currency} ${Math.round(tour.price)}`}` : tour.priceLabel ?? null }, L),
    // REQ-831; noindex = sin hreflang (REQ-662). REQ-11034: un viaje (kind own) no tiene proveedor de catálogo y se
    // indexa siempre, como en sitemapInput; antes caía en «freetour» y salía noindex con hreflang.
    // REQ-11687: también la ficha con ≥10 reseñas en una ciudad noindex (país indexable, proveedor con permiso).
    index: fichaIndexable(tour, city, country) && (tour.kind === "own" || indexableProvider(provider)), // REQ-11753
  }, siteUrl, tour.href, L, tourLangs(tour, city, country));
  return {
    facts: { duration, guideLanguages: langs.length ? langs.join(", ") : null },
    enrichment,
    enBreve: enBreve(ficha),
    facets,
    meta,
    crumbs,
    heading: tourHeading({ title: tour.title, provider: tour.provider, isFreeTour: tour.isFreeTour }),
    badge: primeraPiezaBadge({ isFreeTour: tour.isFreeTour, fullPricePerGroup: {}, groupSize: 1 }),
    notice,
    operatedBy: by,
    labels: tax ? (bloque ? blockLabels(bloque) : tourLabels(tax.formato, lang, tour.atributos ?? [])) : [], // REQ-544: chips de atributos fuera de la foto; REQ-10686: del bloque único
    jsonLd: [
      // REQ-571…574: reemplaza a productJsonLd (EUR fijo y AggregateRating del proveedor); productJsonLd queda sin uso, no se borra.
      fichaJsonLd(provider === "freetour" ? ficha : { ...ficha, description: meta.description }), // REQ-11755: el texto propio de la página; FREETOUR sigue sin description (REQ-805, Gate 2)
      crumbsLd(siteUrl, crumbs, L),
    ],
  };
}

export interface TransportCard { id: string; title: string; description: string; chargedByLabel: string; price: string | null; href: string; label: string; external: boolean }

// REQ-11715: `yaListados` = la sección ya muestra los viajes de transporte de la ciudad; el enlace a su listado sobra.
// REQ-088: sección Traslados de la ciudad desde el registro de complementos (src/companions), sin código por proveedor.
export function cityTransportCards(groups: HubGroup[], cityName: string, transfersVisible: boolean, yaListados = false): TransportCard[] {
  const here = fold(cityName);
  return groups
    .filter((g) => g.group === "transporte")
    .flatMap((g) => g.cards)
    .flatMap((c): TransportCard[] => {
      if (c.cta.kind === "widget") return transfersVisible ? [{ ...pick(c), href: "/traslados", label: c.cta.label, external: false }] : [];
      if (!c.cities.some((x) => fold(x) === here) || (yaListados && c.cta.kind === "catalog")) return [];
      return [{ ...pick(c), href: c.cta.url, label: c.cta.label, external: c.cta.kind !== "catalog" }]; // REQ-11595
    });
}
const pick = (c: HubGroup["cards"][number]) => ({ id: c.id, title: c.title, description: c.description, chargedByLabel: c.chargedByLabel, price: c.price });

export interface GoneView { title: string; cityName: string; cityHref: string }
export const GONE_PATH = "/tour-retirado";
const DEST_HREF = /^\/destinos(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){0,2}$/;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

// REQ-092: a dónde reescribe el middleware un tour removed (la página lleva el header del sitio y responde 410).
// Solo el id: la página lee título y ciudad de la base (un texto en la URL lo podría armar cualquiera; preview PR #128).
export function goneRewritePath(tourId: string): string {
  return `${GONE_PATH}?${new URLSearchParams({ id: tourId }).toString()}`;
}

export interface GonePlace {
  status: "active" | "missing" | "removed";
  title: string;
  cityName: string;
  countrySlug: string | null;
  citySlug: string | null;
  cityLive: boolean;
}

const GONE_FIXED: GoneView = { title: "Esta experiencia", cityName: "otros destinos", cityHref: ROUTES.destinos };

// REQ-092: lo que muestra la página 410, desde la fila de la base. Sin tour o si no está retirado: texto fijo.
export function goneViewFromPlace(p: GonePlace | null): GoneView {
  if (!p || p.status !== "removed") return GONE_FIXED;
  const href = p.cityLive && p.countrySlug && p.citySlug ? `${ROUTES.destinos}/${p.countrySlug}/${p.citySlug}` : "";
  const live = DEST_HREF.test(href);
  return {
    title: p.title.trim().slice(0, 160) || GONE_FIXED.title,
    cityName: live ? p.cityName.trim().slice(0, 120) || GONE_FIXED.cityName : GONE_FIXED.cityName,
    cityHref: live ? href : ROUTES.destinos,
  };
}

/**
 * Oculto (no se usa desde el preview del PR #128): leía título y ciudad de ?t= y ?c=, que cualquiera puede armar.
 * Se conserva por la regla de no borrar código; la página usa goneViewFromPlace.
 */
export function goneView(sp: Record<string, string | string[] | undefined>): GoneView {
  const href = one(sp.h);
  return {
    title: one(sp.t).trim().slice(0, 160) || "Esta experiencia",
    cityName: one(sp.c).trim().slice(0, 120) || "otros destinos",
    cityHref: DEST_HREF.test(href) ? href : ROUTES.destinos,
  };
}

// REQ-11609: página de región («Viajes a Europa desde México»), como Mega Travel; mismos idiomas que /destinos.
export function regionPage(tree: CountryNode[], region: Region, siteUrl: string, lang: SupportedLanguage = "es") {
  const c = hubCopy(lang);
  const shown = tree.filter((x) => x.indexable && continentOf(x.iso2) === region.continent);
  const path = regionPath(region);
  const h1 = regionH1(region, lang);
  const crumbs = [homeCrumb(lang), destinosCrumb(lang), { name: h1, href: path }];
  const byTours = [...shown].sort((a, b) => b.cities.reduce((n, ci) => n + ci.activeTours, 0) - a.cities.reduce((n, ci) => n + ci.activeTours, 0));
  const top4 = byTours.slice(0, 4).map((x) => x.name);
  const intro = regionDescription(region, lang, byTours.length > 4 ? `${top4.join(", ")}${lang === "es" ? " y más" : "…"}` : list(top4, c.and));
  return {
    intro, // completa en la página; la description de Google va recortada
    meta: localeMeta({
      title: regionTitle(region, lang),
      description: clip(intro),
      index: shown.length > 0,
    }, siteUrl, path, lang, HUB_LANGS) satisfies PageMeta,
    h1,
    crumbs,
    featured: featuredCostoPrimeroDe(shown.flatMap((x) => x.cities.flatMap(allTours)), lang), // REQ-11218
    jsonLd: present([crumbsLd(siteUrl, crumbs, lang), listLd(siteUrl, h1, byTours, lang)]),
  };
}

/** REQ-11579: página de una atracción (3 o más tours). `p` sale del árbol en español; nombres de país y ciudad, en el idioma de la página. */
// REQ-11579
export function atraccionPage(p: AtraccionPagina, lugar: { country: string; city: string }, siteUrl: string, lang: SupportedLanguage = "es") {
  const copy = atraccionCopy(p, lang, lugar.city);
  const nombre = atraccionNombre(p.atraccion, lang);
  const tours = p.tours.map((t) => ({ ...t, title: lang !== "es" && t.titleEn?.trim() ? t.titleEn.trim() : t.title }));
  const crumbs = [homeCrumb(lang), destinosCrumb(lang), { name: lugar.country, href: p.country.href }, { name: lugar.city, href: p.city.href }, { name: nombre, href: p.href }];
  return {
    meta: localeMeta({ title: copy.titulo, description: clip(copy.intro), index: p.indexed }, siteUrl, p.href, lang, atraccionLangs(p)) satisfies PageMeta,
    h1: copy.h1,
    intro: copy.intro,
    crumbs,
    conCosto: tours.filter((t) => !t.isFreeTour),
    libres: tours.filter((t) => t.isFreeTour),
    jsonLd: present([p.atraccion.actividad ? null : touristAttractionJsonLd({ name: nombre, url: urlIn(siteUrl, p.href, lang), description: copy.intro, city: lugar.city, countryCode: p.country.iso2 }) /* REQ-11755 */, crumbsLd(siteUrl, crumbs, lang), listLd(siteUrl, copy.h1, tours, lang)]),
  };
}
