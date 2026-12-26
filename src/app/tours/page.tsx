import { ToursPageClient } from '@/components/tours/ToursPageClient';
import { SiteFooter } from '@/components/home/v2/SiteFooter';
import { siteFooterFromEnv } from '@/layout/lib/site-footer';
import { fetchTours, fetchCountries, fetchToursMetadata } from '@/actions/tours';
import { getRouteLanguage, routeLanguageState } from '@/i18n/server';
import { hubLocaleMetadata } from '@/i18n/metadata';
import { OG_IMAGES } from '@/seo/lib/meta';
import type { TourFilters } from '@/lib/db/repositories/tour-repository';
import type { PaginationParams } from '@/lib/db/pagination';
import { paginaCanonica } from '@/tours/lib/pagina-canonica';
import { parseSort, sortToPagination } from '@/tours/lib/sort';
import { parseExtraFilters } from '@/tours/lib/extra-filters';
import { parseDurationRange } from '@/tours/lib/duration';
import { loadFx, loadTripCards } from '@/trips/public-load';
import { toursTrips } from '@/trips/lib/public';
import { getPrisma } from '@/lib/prisma';
import { countryCodesFor, orFallback } from '@/tours/lib/page-fallbacks';
import { cached, cacheKey, POLICY } from '@/cache/edge';
import type { Metadata } from 'next';
import { taxonomyFiltersEnabled, toursRobots } from '@/taxonomy/lib/filters';
import { formatDefs } from '@/taxonomy/lib/format-defs';
import { DEFAULT_DICTIONARY } from '@/taxonomy/data';
import { catalogDescription, catalogName, catalogTitle } from '@/tours/lib/catalog-name';
import { slimToursPage, slimCountries } from '@/tours/lib/page-payload';
import { ownTripsFirstPaint, ownTripsQueryFromParams } from '@/tours/lib/own-trips-view';
import { JsonLd } from '@/components/destinations/JsonLd';
import { catalogCrumbs, crumbsBreadcrumb, toursItemList } from '@/seo/lib/listing-ld';
import { hubCopy } from '@/destinations/lib/hub-copy';
import { canonicalHrefs } from '@/seo/lib/itemlist';
import { withFinalTripPath } from '@/tours/lib/card-sources';
import { getDestinations, getDestinationsIn, primeraPiezaOn, siteUrl } from '@/destinations/server';
import { redirect } from 'next/navigation';
import { localizePath } from '@/i18n/lib/path';
import { BUS_HREF, soloBus } from '@/search/lib/bus-turistico';
import { paginaExacta } from '@/search/lib/pagina-destino'; // REQ-11759
import { transformDBToursToUITours } from '@/lib/db/tour-transformer';
import type { TourWithRelations } from '@/lib/db/repositories/tour-repository';

const taxonomyOn = () => taxonomyFiltersEnabled(process.env as Record<string, string | undefined>);
const toQuery = (params: Record<string, string | undefined>) =>
  new URLSearchParams(Object.entries(params).filter(([, v]) => typeof v === 'string') as [string, string][]);

// REQ-174 (sitelinks-google): title = nombre del menú + marca («Experiencias | Travel Puzzle»).
/** T4 (REQ-413): con un filtro de la taxonomía, noindex,follow y canonical a /tours; sin él (o apagada), nada cambia. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }): Promise<Metadata> {
  const lang = await getRouteLanguage();
  const title = catalogTitle(lang);
  const description = catalogDescription(lang); // REQ-11563
  const q = toQuery(await searchParams);
  const r = toursRobots(q, taxonomyOn());
  // REQ-660 REQ-661 REQ-670 (Gate 3): con LOCALE_URLS_ENABLED, canonical del idioma y hreflang; con filtro, noindex y sin hreflang.
  const loc = await hubLocaleMetadata('/tours', { filtered: !!r.robots });
  // REQ-12001: la página 2 en adelante se canoniza a sí misma (Google: no usar la primera como canonical de las demás).
  const pagina = r.robots ? null : paginaCanonica(q);
  if (loc && pagina) {
    const url = `${loc.meta.alternates?.canonical}?page=${pagina}`;
    return { title: { absolute: title }, description, ...loc.meta, alternates: { canonical: url }, openGraph: { title, description, ...loc.meta.openGraph, url } };
  }
  if (loc) return { title: { absolute: title }, description, ...loc.meta, openGraph: { title, description, ...loc.meta.openGraph } };
  return { title: { absolute: title }, description, openGraph: { title, description, images: OG_IMAGES /* REQ-11014 */ }, ...(r.robots ? { robots: r.robots, alternates: { canonical: r.canonical } } : {}) };
}

interface ToursPageProps {
  searchParams: Promise<{
    countryId?: string;
    cityId?: string;
    minPrice?: string;
    maxPrice?: string;
    search?: string;
    page?: string;
    sort?: string;
    duracion?: string;
    [k: string]: string | undefined;
  }>;
}

export default async function ToursPage({ searchParams }: ToursPageProps) {
  // Get language from cookies, default to 'en'
  const language = await getRouteLanguage();
  
  // Parse URL search params
  const params = await searchParams;
  
  // REQ-11759: buscar solo «París» o «Torre Eiffel» abre su página, desde cualquier buscador del sitio; con filtros, la lista de siempre.
  if (params.search && Object.keys(params).length === 1) {
    const { locked } = await routeLanguageState();
    if (soloBus(params.search)) redirect(locked ? localizePath(BUS_HREF, language) : BUS_HREF); // REQ-11826
    const destino = await Promise.all([getDestinations(), getDestinationsIn(language)]).then((t) => paginaExacta(t, params.search!)).catch((e) => { console.error('[tours] página del destino:', (e as Error).message); return null; });
    if (destino) redirect(locked ? localizePath(destino, language) : destino);
  }

  // REQ-049..056: "hoy" se calcula en el servidor (render determinista, INC-001)
  const today = new Date().toISOString().slice(0, 10);
  const taxonomy = taxonomyOn();
  const extra = parseExtraFilters(toQuery(params), today, { taxonomy });
  // Build filters from URL params
  const filters: TourFilters = {
    language,
    countryId: params.countryId ? parseInt(params.countryId, 10) : undefined,
    cityId: params.cityId ? parseInt(params.cityId, 10) : undefined,
    minPrice: params.minPrice ? parseFloat(params.minPrice) : undefined,
    maxPrice: params.maxPrice ? parseFloat(params.maxPrice) : undefined,
    durationRange: parseDurationRange(params.duracion),
    ...extra,
    taxonomy,
  };
  
  // Build pagination from URL params
  const pagination: PaginationParams = {
    page: params.page ? parseInt(params.page, 10) : 1,
    limit: 20,
    ...sortToPagination(parseSort(params.sort, !!params.search)),
    ...(params.search && {
      searchValue: params.search,
      searchBy: ['title', 'brief', 'description'],
    }),
  };

  // Fetch initial data in parallel
  const [toursData, countriesData, metadata, rawTrips, fx] = await Promise.all([
    // Fetch tours with filters from URL params (or defaults)
    fetchTours(filters, pagination),
    // Fetch countries for filters
    // REQ-3490: sin países, los filtros salen sin esa lista; la página no responde 500.
    orFallback(fetchCountries(language), [], 'países de los filtros'),
    // Fetch metadata
    fetchToursMetadata(),
    // Viajes propios y de agencias (vacío con OWN_TOURS_ENABLED apagado).
    // REQ-172: el transporte no es un tour; se lista en /traslados, no aquí (ni chips, ni conteos, ni buscador).
    loadTripCards(language).then(toursTrips),
    // REQ-1254: tipo de cambio del día para el rango de precio (si falla, el rango solo dice EUR).
    loadFx().catch(() => null),
  ]);
  // REQ-582: URL canónica final de cada tarjeta (ItemList y enlaces). REQ-11524: los viajes enlazan su ficha final, sin el 301 de /viajes.
  const resolve = primeraPiezaOn() ? canonicalHrefs(await getDestinations().catch(() => null)) : undefined;
  const ownTrips = rawTrips.map(withFinalTripPath(resolve));
  // REQ-3489: con reintento si D1 está saturada; si sigue fallando, las tarjetas salen sin código de país.
  const countryCodeById = await countryCodesFor(ownTrips.length > 0, () => cached(cacheKey('countryCodes', { v: 1 }), POLICY.countries, () => getPrisma().country.findMany({ select: { id: true, code: true } }))); // REQ-11454

  // Format lastUpdated date on server to avoid hydration mismatch
  const localeMap: Record<string, string> = {
    en: 'en-US',
    es: 'es-ES',
    pt: 'pt-PT',
    de: 'de-DE',
    fr: 'fr-FR',
    it: 'it-IT',
  };
  const formattedLastUpdated = metadata.lastUpdated
    ? new Date(metadata.lastUpdated).toLocaleDateString(localeMap[language] || 'en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    : null;

  // REQ-582: ItemList de lo que lista la página (tours de esta página y viajes), con la URL canónica final.
  const pageTours = transformDBToursToUITours(((toursData as { data?: unknown[] } | null)?.data ?? []) as TourWithRelations[], language);
  const list = toursItemList({ siteUrl: siteUrl(), name: catalogName(language), tours: pageTours, trips: ownTrips, resolve });

  // REQ-11274: un solo arreglo de migas para lo visible y para el BreadcrumbList; con el idioma en la URL, ambos con su prefijo.
  const crumbs = catalogCrumbs(hubCopy(language).home, catalogName(language), '/tours');
  const { locked } = await routeLanguageState();

  return (
    <>
    {/* REQ-11031: migas además del ItemList */}
    <JsonLd data={[crumbsBreadcrumb(siteUrl(), crumbs, locked ? language : undefined), ...(list ? [list] : [])]} />
    <ToursPageClient
      // REQ-10873: al navegador solo lo que pintan la tarjeta y el pin (el JSON-LD de arriba usa las filas completas).
      initialToursData={slimToursPage(toursData, language)}
      initialCountriesData={slimCountries(countriesData, language)}
      initialMetadata={{
        ...metadata,
        lastUpdatedFormatted: formattedLastUpdated,
      }}
      initialLanguage={language}
      crumbs={crumbs}
      // REQ-10979: compactos, con tabla de textos repetidos (el JSON-LD de arriba usa las tarjetas completas).
      // REQ-11307: ya no viajan los 246 en el HTML: solo las 24 tarjetas visibles y los conteos; la lista completa
      // la pide el navegador después (/api/tours/viajes); antes viajaba completa en `ownTripsCompact`.
      ownTripsFirstPaint={ownTripsFirstPaint(ownTrips, { ...ownTripsQueryFromParams(toQuery(params), { countryCodeById, today, taxonomy }), search: (toursData as { busqueda?: string } | null)?.busqueda ?? params.search /* REQ-11825 */ })}
      countryCodeById={countryCodeById}
      today={today}
      showDepartures={process.env.DEPARTURE_FILTERS_ENABLED === 'true'}
      taxonomy={taxonomy}
      formatDefs={taxonomy ? formatDefs(DEFAULT_DICTIONARY) : undefined /* REQ-1256: chips y filtro desde el diccionario */}
      showSuggest={process.env.SEARCH_SUGGEST_ENABLED === 'true'}
      mxnPerEur={fx?.EUR ?? null}
      logSearches={process.env.SEARCH_LOG_ENABLED === 'true'}
    />
    {/* REQ-1100 (D07): el mismo pie del home que el resto del sitio. */}
    <SiteFooter {...siteFooterFromEnv(process.env as Record<string, string | undefined>)} />
    </>
  );
}
