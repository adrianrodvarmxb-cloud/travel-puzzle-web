'use client';
import { ariaCopy } from '@/i18n/lib/aria-copy';
import { SectionBoundary } from '@/components/common/SectionBoundary';

import { useState, useEffect, useCallback, useRef, useMemo, startTransition } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useLocalizedHref } from '@/components/i18n/useLocalizedHref';
import { useLanguage } from '@/lib/language-context';
import { Navbar } from '@/components/layout/Navbar';
import { ExperienceCard } from '@/components/tours/ExperienceCard';
import { fromCatalogTour } from '@/tours/lib/card-sources';
import { OwnTripsInTours, ToursKindChips } from '@/components/trips/OwnTripsInTours';
import { FormatChips } from '@/components/tours/FormatChips';
import { formatChips } from '@/tours/lib/format-chips';
import { filtersCopy } from '@/tours/lib/filters-copy'; // REQ-11426 REQ-11528
import type { FormatDef } from '@/taxonomy/lib/format-defs';
import type { TripCard } from '@/trips/public-load';
import { unpackOwnTrips, type PackedTrip } from '@/tours/lib/own-trips-payload';
import { unpackTripsInBrowser, type CompactTrips } from '@/tours/lib/own-trips-compact';
import { isCompactTrips, ownTripsUrl, ownTripsView, parseToursKind, viewFromFirstPaint, type OwnTripsFirstPaint, type OwnTripsView } from '@/tours/lib/own-trips-view';
import { whenIdle } from '@/perf/lib/idle';
import { DEFER_PAINT_FROM } from '@/tours/lib/defer-paint';
import { isOwnKindFilter, type ToursKindFilter } from '@/trips/lib/public';
import { TourFiltersPanel } from '@/components/tours/TourFiltersPanel';
import { TourGridSkeleton } from '@/components/tours/TourGridSkeleton';
import { ToursHeader } from '@/components/tours/ToursHeader';
import { SearchNote, SearchRecovery } from '@/components/search/SearchRecovery';
import { useSearchLog } from '@/components/search/useSearchLog';
import { MobileFiltersToggle } from '@/components/tours/MobileFiltersToggle';
import { DurationFilter } from '@/components/tours/DurationFilter';
import { MoreFilters } from '@/components/tours/filters/MoreFilters';
import { FiltersSheet } from '@/components/tours/filters/FiltersSheet';
import { experienciasDisponibles } from '@/tours/lib/available';
import { parseExtraFilters, extraFiltersToParams, countActive, EMPTY_EXTRA, type ExtraFilters } from '@/tours/lib/extra-filters';
import dynamic from 'next/dynamic';
import { ToursMap } from '@/components/tours/ToursMap';
import { TOURS_MAP_SHOWS_ALL } from '@/tours/lib/map-mode';

// REQ-3537: el mismo mapa agrupado de Destinos; la librería solo se carga en el navegador.
const WorldMap = dynamic(() => import('@/components/map/WorldMap').then((m) => m.WorldMap), { ssr: false });
import { ViewToggle, type ToursView } from '@/components/tours/ViewToggle';
import { parseDurationRange, type DurationRange } from '@/tours/lib/duration';
import { toursToPins, tripsToPins } from '@/tours/lib/map-pins';
import { parseSort, sortToPagination, type TourSort } from '@/tours/lib/sort';
import { useTours, useCitiesFromAPI, useTourHighlights } from '@/lib/queries/tours';
import { transformDBToursToUITours, transformCountryForFilter } from '@/lib/db/tour-transformer';
import type { TourFilters as RepositoryTourFilters } from '@/lib/db/repositories/tour-repository';
import type { TourFilters as UITourFilters } from '@/lib/utils/tour-search';
import type { PaginationParams, PaginatedResponse } from '@/lib/db/pagination';
import type { TourWithRelations } from '@/lib/db/repositories/tour-repository';
import type { CountryWithTranslations } from '@/types';
import type { SlimTourRow, ToursPagePayload } from '@/tours/lib/page-payload';
import { SupportedLanguage } from '@/types';

interface ToursPageClientProps {
    /** REQ-11274: migas visibles de /tours (las mismas del BreadcrumbList, armadas en el servidor). */
    crumbs?: { name: string; href: string }[];
    /** REQ-10873: carga recortada (`slimToursPage`): solo lo que pintan la tarjeta y el pin. */
    initialToursData: ToursPagePayload<SlimTourRow> | null;
    initialCountriesData: CountryWithTranslations[];
    initialMetadata: {
        lastUpdated: string | null;
        lastUpdatedFormatted: string | null;
        totalTours: number;
        syncStatus: string;
    };
    initialLanguage: SupportedLanguage;
    /** Viajes propios y de agencias publicados (vacío si OWN_TOURS_ENABLED está apagado). */
    ownTrips?: TripCard[];
    /** REQ-10979: los mismos viajes, compactos (fechas en tramos, sin campos que la página no usa); si viene, manda. */
    ownTripsPacked?: PackedTrip[];
    /** REQ-10979 parte 2: los mismos viajes con tabla de textos repetidos y números cortos; si viene, manda sobre los anteriores. */
    ownTripsCompact?: CompactTrips;
    /**
     * REQ-11307: primera pintura calculada en el servidor (24 tarjetas visibles y los conteos); la lista completa se pide
     * después a `/api/tours/viajes`. Si viene, manda sobre los anteriores hasta que llega la lista completa.
     */
    ownTripsFirstPaint?: OwnTripsFirstPaint;
    /** id de país del catálogo → código ISO, para filtrar los viajes por país. */
    countryCodeById?: Record<number, string>;
    /** Fecha de hoy (YYYY-MM-DD) calculada en el servidor. */
    today: string;
    /** REQ-061: mostrar filtros de idioma y fecha (DEPARTURE_FILTERS_ENABLED). */
    showDepartures?: boolean;
    /** T4 (TAXONOMY_FILTERS_ENABLED): filtro «Tipo de experiencia» por formato en lugar de los grupos viejos. */
    taxonomy?: boolean;
    /** REQ-1256: tipos principales del diccionario (servidor); con ellos, chips y filtro se actualizan solos. */
    formatDefs?: FormatDef[];
    /** REQ-290…292: autocompletado y cero resultados con salida (SEARCH_SUGGEST_ENABLED). */
    showSuggest?: boolean;
    /** REQ-1254: MXN por EUR del día (servidor), para el rango de precio aproximado. */
    mxnPerEur?: number | null;
    /** REQ-340…342: analítica anónima de búsquedas (SEARCH_LOG_ENABLED). */
    logSearches?: boolean;
}

export function ToursPageClient({
    initialToursData,
    initialCountriesData,
    initialMetadata,
    initialLanguage,
    ownTrips: ownTripsFull = [],
    ownTripsPacked,
    ownTripsCompact,
    ownTripsFirstPaint,
    countryCodeById = {},
    today,
    showDepartures = false,
    formatDefs,
    mxnPerEur = null,
    taxonomy = false,
    showSuggest = false,
    crumbs, // REQ-11274
    logSearches = false,
}: ToursPageClientProps) {
    // REQ-10979: el servidor manda los viajes compactos; aquí se desempacan una vez (mismos filtros, tarjetas y mapa).
    // REQ-11307: con `ownTripsFirstPaint` la lista completa aún no está (null) hasta que llega de /api/tours/viajes.
    const [loadedTrips, setLoadedTrips] = useState<TripCard[] | null>(null);
    const ownTrips: TripCard[] | null = useMemo(
        () => (loadedTrips ?? (ownTripsCompact ? unpackTripsInBrowser(ownTripsCompact) : ownTripsPacked ? unpackOwnTrips(ownTripsPacked) : ownTripsFirstPaint ? null : ownTripsFull)),
        [loadedTrips, ownTripsCompact, ownTripsPacked, ownTripsFirstPaint, ownTripsFull],
    );
    const firstView = useMemo(() => (ownTripsFirstPaint ? viewFromFirstPaint(ownTripsFirstPaint) : null), [ownTripsFirstPaint]);
    // REQ-11307: pide la lista completa una sola vez (si falla, se queda la primera pintura y se reintenta al siguiente aviso).
    const loadingAll = useRef(false);
    const needAllTrips = useCallback(() => {
        if (ownTrips || !firstView || firstView.total === 0 || loadingAll.current) return;
        loadingAll.current = true;
        fetch(ownTripsUrl(initialLanguage))
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
            .then((body: unknown) => {
                if (!isCompactTrips(body)) throw new Error('forma inválida');
                const trips = unpackTripsInBrowser(body);
                startTransition(() => setLoadedTrips(trips));
            })
            .catch((e) => { loadingAll.current = false; console.warn('[tours] lista completa de viajes:', (e as Error).message); });
    }, [ownTrips, firstView, initialLanguage]);
    // REQ-11307 (REQ-1562): en tiempo ocioso, para no competir con la hidratación ni con la primera interacción.
    useEffect(() => {
        let alive = true;
        whenIdle().then(() => { if (alive) needAllTrips(); });
        return () => { alive = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const { t, language } = useLanguage();
    const router = useRouter();
    const pathname = usePathname();
    const localize = useLocalizedHref();
    const searchParams = useSearchParams();

    // Parse filters and pagination from URL params
    const parseUrlParams = useCallback(() => {
        const filters: UITourFilters = {};
        const pagination: PaginationParams = {
            page: 1,
            limit: 20,
        };

        // Parse filters from URL
        const countryId = searchParams.get('countryId');
        const cityId = searchParams.get('cityId');
        const minPrice = searchParams.get('minPrice');
        const maxPrice = searchParams.get('maxPrice');
        const search = searchParams.get('search');
        const page = searchParams.get('page');

        if (countryId) filters.countryId = parseInt(countryId, 10);
        if (cityId) filters.cityId = parseInt(cityId, 10);
        if (minPrice) filters.minPrice = parseFloat(minPrice);
        if (maxPrice) filters.maxPrice = parseFloat(maxPrice);
        if (search) filters.search = search;
        if (page) pagination.page = parseInt(page, 10);

        return { filters, pagination };
    }, [searchParams]);

    // Initialize state from URL params (only on mount)
    // Tipo (gate L): todo, free tours o viajes propios/de agencias por tipo. Va en la URL como ?tipo=.
    const [kind, setKind] = useState<ToursKindFilter>(() => {
        // REQ-172: ?tipo=transporte ya no es un filtro de /tours (el middleware lo manda a /traslados).
        // REQ-11307: la misma lectura que usa el servidor para la primera pintura.
        return parseToursKind(searchParams.get('tipo'));
    });
    const changeKind = (k: ToursKindFilter) => {
        setKind(k);
        const q = new URLSearchParams(searchParams.toString());
        if (k === 'all') q.delete('tipo'); else q.set('tipo', k);
        router.replace(localize(`${pathname}${q.toString() ? `?${q}` : ''}`), { scroll: false }); // REQ-655
    };
    const [uiFilters, setUiFilters] = useState<UITourFilters>(() => {
        const { filters } = parseUrlParams();
        return filters;
    });
    const [pagination, setPagination] = useState<PaginationParams>(() => {
        const { pagination: pag } = parseUrlParams();
        return pag;
    });

    // Orden (?sort=…); por defecto, los que tienen más reseñas
    const [sort, setSort] = useState<TourSort>(() => parseSort(searchParams.get('sort'), !!searchParams.get('search')));
    // REQ-048: al buscar sin un orden elegido se ordena por relevancia; al quitar la búsqueda vuelve a "más reseñas".
    const searching = !!uiFilters.search;
    useEffect(() => {
        setSort((s) => (searching ? (s === 'reviews' && !searchParams.get('sort') ? 'relevance' : s) : (s === 'relevance' ? 'reviews' : s)));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searching]);
    const [filtersOpen, setFiltersOpen] = useState(false);
    // Duración (?duracion=short|mid|long)
    const [duration, setDuration] = useState<DurationRange | null>(() => parseDurationRange(searchParams.get('duracion')));
    // REQ-049..056: filtros estilo Civitatis en un solo estado; "hoy" llega del servidor (render determinista)
    const [extra, setExtra] = useState<ExtraFilters>(() => parseExtraFilters(new URLSearchParams(searchParams.toString()), today, { taxonomy }));
    const extraKey = extraFiltersToParams(extra).toString();
    const changeExtra = (next: ExtraFilters) => { setExtra(next); setPagination((p) => ({ ...p, page: 1 })); };
    // Lista o mapa (celular y tablet) y tour resaltado en el mapa
    const [view, setView] = useState<ToursView>('list');
    const [activeId, setActiveId] = useState<string | null>(null);

    // Convert UI filters to repository filters
    const repositoryFilters: RepositoryTourFilters = {
        language,
        countryId: uiFilters.countryId,
        cityId: uiFilters.cityId,
        minPrice: uiFilters.minPrice,
        maxPrice: uiFilters.maxPrice,
        durationRange: duration,
        ...extra,
    };

    // Build pagination with search if provided
    const paginationWithSearch: PaginationParams = {
        ...pagination,
        ...sortToPagination(sort),
        ...(uiFilters.search && {
            searchValue: uiFilters.search,
            searchBy: ['title', 'brief', 'description'],
        }),
    };

    // Check if we should use initial data
    // The server component fetches data based on URL params, so initialData should match
    // React Query will use initialData if the query key matches (filters + pagination)
    const hasFilters =
        Object.keys(uiFilters).length > 0 || pagination.page !== 1 || !!uiFilters.search;

    // Check if current filters/pagination match what was fetched on server
    // The server component reads URL params, so if URL has params, initialData matches those params
    // We need to check if current state matches the initial server-fetched data
    const serverFilters = {
        countryId: searchParams.get('countryId') ? parseInt(searchParams.get('countryId')!, 10) : undefined,
        cityId: searchParams.get('cityId') ? parseInt(searchParams.get('cityId')!, 10) : undefined,
        minPrice: searchParams.get('minPrice') ? parseFloat(searchParams.get('minPrice')!) : undefined,
        maxPrice: searchParams.get('maxPrice') ? parseFloat(searchParams.get('maxPrice')!) : undefined,
    };
    const serverPage = searchParams.get('page') ? parseInt(searchParams.get('page')!, 10) : 1;
    const serverSearch = searchParams.get('search') || undefined;
    
    const matchesInitialData = 
        repositoryFilters.countryId === serverFilters.countryId &&
        repositoryFilters.cityId === serverFilters.cityId &&
        repositoryFilters.minPrice === serverFilters.minPrice &&
        repositoryFilters.maxPrice === serverFilters.maxPrice &&
        paginationWithSearch.searchValue === serverSearch &&
        paginationWithSearch.page === serverPage &&
        sort === parseSort(searchParams.get('sort'), !!searchParams.get('search')) &&
        duration === parseDurationRange(searchParams.get('duracion')) &&
        extraKey === extraFiltersToParams(parseExtraFilters(new URLSearchParams(searchParams.toString()), today, { taxonomy })).toString() &&
        language === initialLanguage;

    // Fetch tours with filters and pagination
    // Only pass initialData if query key matches (no filters, page 1, same language)
    // This prevents React Query from using stale initialData when filters change
    const { data: toursData, isLoading: isLoadingTours } = useTours(
        repositoryFilters,
        paginationWithSearch,
        {
            initialData: matchesInitialData ? initialToursData : undefined,
        }
    );

    // Use fetched data (React Query will use initialData if available)
    const currentToursData = toursData;

    // Fetch cities for filters (only when country is selected)
    const { data: citiesData, isLoading: isLoadingCities } = useCitiesFromAPI(uiFilters.countryId, language);

    // Transform data for UI
    const tours = currentToursData?.data
        ? transformDBToursToUITours(currentToursData.data, language)
        : [];
    // Frases de reseñas reales de 5 ★ para las tarjetas (llegan después de la lista; si no hay, se ve la descripción).
    const { data: highlights } = useTourHighlights(tours.map((x) => x.externalId), language);
    const countries = initialCountriesData.map(country =>
        transformCountryForFilter(country, language)
    );
    const cities = citiesData || []; // API already returns in correct format

    // Pines del mapa: los tours de esta página con punto de encuentro válido
    const pins = useMemo(() => {
        const rows = currentToursData?.data ?? [];
        return toursToPins(tours.map((x) => ({
            id: x.id,
            externalId: x.externalId,
            title: x.title,
            image: x.images.find((img) => img && img.trim() !== '') ?? null,
            price: x.price,
            currency: x.currency,
            meetingPoint: rows.find((r: { id: string }) => r.id === x.id)?.meetingPoint ?? null,
        })));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentToursData, language]);

    const sortRef = useRef<TourSort>(sort);
    sortRef.current = sort;
    const durationRef = useRef<DurationRange | null>(duration);
    durationRef.current = duration;
    const extraRef = useRef(extra);
    extraRef.current = extra;

    // Update URL params when filters or pagination change
    const updateUrlParams = useCallback(
        (filters: UITourFilters, pagination: PaginationParams) => {
            const params = new URLSearchParams();

            // Add filter params
            if (filters.countryId) params.set('countryId', filters.countryId.toString());
            if (filters.cityId) params.set('cityId', filters.cityId.toString());
            if (filters.minPrice !== undefined) params.set('minPrice', filters.minPrice.toString());
            if (filters.maxPrice !== undefined) params.set('maxPrice', filters.maxPrice.toString());
            if (filters.search) params.set('search', filters.search);
            if (sortRef.current !== 'reviews' && sortRef.current !== 'relevance') params.set('sort', sortRef.current); // REQ-048: relevancia es el defecto al buscar
            if (durationRef.current) params.set('duracion', durationRef.current);
            extraFiltersToParams(extraRef.current, params);

            // Add pagination params (only if not page 1)
            if (pagination.page && pagination.page > 1) {
                params.set('page', pagination.page.toString());
            }

            // Update URL without causing a page reload
            const newUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
            router.replace(localize(newUrl), { scroll: false }); // REQ-655: con rewrite, pathname puede venir sin prefijo
        },
        [pathname, router, localize]
    );

    // Track if we're updating from URL (to prevent loops)
    const isUpdatingFromUrl = useRef(false);
    const isInitialMount = useRef(true);

    // Sync URL when filters or pagination change (but not on initial mount or when updating from URL)
    useEffect(() => {
        if (isInitialMount.current) {
            isInitialMount.current = false;
            return;
        }
        if (isUpdatingFromUrl.current) {
            return;
        }
        updateUrlParams(uiFilters, pagination);
    }, [uiFilters, pagination, sort, duration, extraKey, updateUrlParams]);

    // Update state when URL params change (e.g., browser back/forward)
    useEffect(() => {
        const { filters: urlFilters, pagination: urlPagination } = parseUrlParams();
        
        // Only update if URL params actually changed to avoid unnecessary re-renders
        const filtersChanged = 
            urlFilters.countryId !== uiFilters.countryId ||
            urlFilters.cityId !== uiFilters.cityId ||
            urlFilters.minPrice !== uiFilters.minPrice ||
            urlFilters.maxPrice !== uiFilters.maxPrice ||
            urlFilters.search !== uiFilters.search;
        
        const paginationChanged = urlPagination.page !== pagination.page;

        if (filtersChanged || paginationChanged) {
            isUpdatingFromUrl.current = true;
            setUiFilters(urlFilters);
            setPagination(urlPagination);
            // Reset flag after state update
            setTimeout(() => {
                isUpdatingFromUrl.current = false;
            }, 0);
        }
    }, [searchParams, parseUrlParams]);

    // REQ-292: búsqueda original cuando la alternativa única se aplicó sola («no había resultados para…»)
    const [recoveredFrom, setRecoveredFrom] = useState<string | null>(null);
    const handleFilterChange = (newFilters: Partial<UITourFilters>) => {
        if ('search' in newFilters) setRecoveredFrom(null);
        setUiFilters(prev => ({ ...prev, ...newFilters }));
        // Reset to page 1 when filters change
        setPagination(prev => ({ ...prev, page: 1 }));
    };

    const applyRecovery = useCallback((alt: string, from: string) => {
        setUiFilters(prev => ({ ...prev, search: alt }));
        setPagination(prev => ({ ...prev, page: 1 }));
        setRecoveredFrom(from);
    }, []);

    const handleDurationChange = (next: DurationRange | null) => {
        setDuration(next);
        setPagination(prev => ({ ...prev, page: 1 }));
    };

    const handleSortChange = (next: TourSort) => {
        setSort(next);
        setPagination(prev => ({ ...prev, page: 1 }));
    };

    // REQ-056: viajes propios que coinciden (para el conteo del botón "Ver N experiencias")
    // T4 (REQ-412): conteos por formato = catálogo (del servidor) + viajes propios con los mismos filtros salvo el formato.
    const formatCounts: Record<string, number> | null = taxonomy ? { ...((currentToursData as { facets?: { formato: Record<string, number> } } | undefined)?.facets?.formato ?? {}) } : null;
    // REQ-1421 / REQ-1422: conteos de tema y atributo del servidor (los viajes propios no suman: aún no los traen).
    const facets = (currentToursData as { facets?: { tema?: Record<string, number>; atrib?: Record<string, number> } } | undefined)?.facets;
    const temaCounts = taxonomy ? facets?.tema ?? {} : null;
    const atribCounts = taxonomy ? facets?.atrib ?? {} : null;
    // REQ-11307: los filtros de los viajes propios en un solo objeto; la vista se calcula una vez (antes, 3 filtrados por render).
    const ownCountryCode = uiFilters.countryId ? countryCodeById[uiFilters.countryId] ?? null : null;
    const ownCityName = uiFilters.cityId ? cities.find((x) => x.id === uiFilters.cityId)?.name ?? null : null;
    const ownSearch = (currentToursData as { busqueda?: string } | undefined)?.busqueda ?? uiFilters.search; // REQ-11825: corregido, igual que los tours
    const ownQueryKey = JSON.stringify([ownCountryCode, kind, ownSearch, ownCityName, uiFilters.minPrice, uiFilters.maxPrice, extra, taxonomy]);
    const ownView: OwnTripsView = useMemo(
        // Sin la lista completa todavía, se queda la primera pintura del servidor (idéntica al hidratar).
        () => (ownTrips ? ownTripsView(ownTrips, { countryCode: ownCountryCode, kind, search: ownSearch, cityName: ownCityName, minPrice: uiFilters.minPrice, maxPrice: uiFilters.maxPrice, extra, taxonomy }) : firstView!),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [ownTrips, firstView, ownQueryKey],
    );
    // REQ-11307: al primer cambio de filtro se pide la lista completa sin esperar el tiempo ocioso.
    const firstQueryKey = useRef(ownQueryKey);
    useEffect(() => { if (ownQueryKey !== firstQueryKey.current) needAllTrips(); }, [ownQueryKey, needAllTrips]);
    // T4 (REQ-412): los viajes propios suman a los conteos por formato con los mismos filtros salvo el formato.
    if (formatCounts) for (const [f, n] of Object.entries(ownView.formatCounts)) formatCounts[f] = (formatCounts[f] ?? 0) + n;
    // REQ-1346 (INC-008): viajes que coinciden con los filtros en cualquier página; el encabezado suma catálogo + viajes
    // (el mismo total que el inicio y que la suma del filtro).
    const ownMatches = ownView.matches;
    // REQ-3527 / REQ-3528 (REQ-1605): los viajes de cualquier proveedor que coinciden con los filtros también van al mapa,
    // en la misma página donde la lista los muestra (la 1). Sin lista de proveedores: uno nuevo entra solo.
    const ownPinKey = (pagination.page ?? 1) === 1 ? ownMatches.map((t) => t.id).join(',') : '';
    const tripPins = useMemo(
        () => (ownPinKey ? tripsToPins(ownMatches) : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [ownPinKey],
    );
    const mapPins = useMemo(() => [...pins, ...tripPins], [pins, tripPins]);
    const ownCount = (pagination.page ?? 1) === 1 ? ownView.matchCount : 0;
    const clearAllFilters = () => {
        setUiFilters((prev) => ({ search: prev.search }));
        setDuration(null);
        setExtra(EMPTY_EXTRA);
        setPagination((p) => ({ ...p, page: 1 }));
    };
    const activeFilters = [uiFilters.countryId, uiFilters.cityId, uiFilters.minPrice, uiFilters.maxPrice, duration ?? undefined].filter((v) => v !== undefined).length + countActive(extra);

    const handlePaginationChange = (newPage: number) => {
        setPagination(prev => ({ ...prev, page: newPage }));
    };
    // REQ-12001: la paginación son enlaces que un buscador puede seguir.
    const pageHref = (n: number) => {
        const q = new URLSearchParams(searchParams.toString());
        if (n > 1) q.set('page', String(n)); else q.delete('page');
        return localize(`${pathname}${q.toString() ? `?${q}` : ''}`);
    };
    const goToPage = (n: number) => (e: React.MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return; // abrir en otra pestaña
        e.preventDefault();
        handlePaginationChange(n);
    };

    const pageInfo = currentToursData?.pagination;
    // REQ-340/342: una búsqueda y sus clics, sin datos personales (apagado: no manda nada)
    const logClick = useSearchLog(logSearches, uiFilters.search, language, pageInfo?.total, isLoadingTours);
    // REQ-170 / REQ-522: etiquetas de precio y formato armadas en el servidor (fetchTours).
    const cardExtras = currentToursData as { priceLabels?: Record<string, { main: string; approx: string | null }>; cardFormats?: Record<string, string>; cardHrefs?: Record<string, string>; cardCancel?: string[] } | undefined;
    const cancelIds = new Set(cardExtras?.cardCancel ?? []); // REQ-11140

    return (
        <div className="min-h-screen bg-background">
            <Navbar />

            <main className="tp-dark min-h-screen pb-24">
                <ToursHeader
                    total={experienciasDisponibles(pageInfo?.total || 0, []) + ownView.available /* REQ-11307: los viajes suman con la misma función, en ownTripsView (servidor en la primera pintura) */}
                    lastUpdated={initialMetadata?.lastUpdatedFormatted ?? undefined}
                    search={uiFilters.search || ''}
                    onSearch={(value) => handleFilterChange({ search: value || undefined })}
                    sort={sort}
                    onSort={handleSortChange}
                    suggest={showSuggest}
                    crumbs={crumbs}
                />

                <div id="tours-results" className="mx-auto grid max-w-[1600px] scroll-mt-20 grid-cols-1 gap-6 px-4 pt-8 md:px-8 lg:grid-cols-4 xl:grid-cols-12">
                    {/* Filtros */}
                    <aside className="lg:col-span-1 xl:col-span-3">
                        <MobileFiltersToggle open={filtersOpen} onToggle={() => setFiltersOpen((v) => !v)} active={activeFilters} />
                        <FiltersSheet open={filtersOpen} onClose={() => setFiltersOpen(false)} onClear={clearAllFilters} count={(currentToursData?.pagination?.total ?? 0) + ownCount} lang={language}>
                            <TourFiltersPanel
                                filters={uiFilters}
                                onFilterChange={handleFilterChange}
                                countries={countries}
                                cities={cities}
                                isLoadingCities={isLoadingCities}
                                hideSearch
                                hidePrice
                            />
                            {false && <DurationFilter value={duration} onChange={handleDurationChange} /> /* REQ-056: reemplazado por el deslizador de duración */}
                            <MoreFilters formatDefs={formatDefs} mxnPerEur={mxnPerEur} showDepartures={showDepartures} taxonomy={taxonomy} formatCounts={formatCounts} temaCounts={temaCounts} atribCounts={atribCounts} value={extra} onChange={changeExtra} today={today} lang={language} priceLabel={t('tours.filters.priceRange')} price={{ min: uiFilters.minPrice, max: uiFilters.maxPrice }} onPrice={(minPrice, maxPrice) => handleFilterChange({ minPrice, maxPrice })} />
                        </FiltersSheet>
                    </aside>

                    {/* Tours (en celular y tablet se oculta cuando se ve el mapa) */}
                    {/* REQ-11140: la lista ocupa todo el ancho junto a los filtros; el mapa va tras el botón (GetYourGuide, Civitatis). */}
                    <div className={`lg:col-span-3 xl:col-span-9 ${view === 'map' ? 'hidden' : ''}`}>
                        {/* REQ-546…549: con TAXONOMY_FILTERS_ENABLED, los chips son los tipos principales (mismas etiquetas que la
                            tarjeta, desde los datos) y filtran con ?formato=; sin ella quedan los chips viejos por Trip.kind (ocultos, no borrados). */}
                        {taxonomy
                            ? <FormatChips ariaLabel={filtersCopy(language).experienceType /* REQ-11426 REQ-11528 */} chips={formatChips(formatCounts, language, formatDefs)} value={extra.formatos.length === 1 ? extra.formatos[0] : null} onChange={(slug) => changeExtra({ ...extra, formatos: slug ? [slug] : [] })} />
                            : ownView.total > 0 && <ToursKindChips value={kind} onChange={changeKind} lang={language} kinds={ownView.kinds} />}
                        <h2 className="sr-only">{t('tours.resultsHeading', 'Results')}</h2>{/* REQ-11601, REQ-12274: sin salto h1 → h3; va antes de los viajes propios */}
                        {ownView.total > 0 && (pagination.page ?? 1) === 1 && (
                            <SectionBoundary name="viajes-en-tours"><OwnTripsInTours trips={ownMatches} matched={{ list: ownMatches, total: ownView.matchCount }} onMore={needAllTrips} kind={taxonomy ? 'all' : kind} lang={language} countryCode={uiFilters.countryId ? countryCodeById[uiFilters.countryId] ?? null : null} search={uiFilters.search} extra={extra} cityName={uiFilters.cityId ? cities.find((x) => x.id === uiFilters.cityId)?.name ?? null : null} minPrice={uiFilters.minPrice} maxPrice={uiFilters.maxPrice} /></SectionBoundary>
                        )}
                        {!taxonomy && isOwnKindFilter(kind) ? null : isLoadingTours ? (
                            <TourGridSkeleton count={6} />
                        ) : tours.length === 0 && showSuggest && uiFilters.search ? (
                            <SectionBoundary name="busqueda-sin-resultados">
                                <SearchRecovery q={uiFilters.search} language={language} onApply={applyRecovery} />
                            </SectionBoundary>
                        ) : tours.length === 0 ? (
                            <div data-sin-resultados className="rounded-2xl border border-white/10 bg-[#121D45] px-6 py-14 text-center">
                                <p className="font-display text-2xl font-semibold text-white">{t('tours.noResults')}</p>
                                <p className="mt-2 text-[#A9B6D6]">{t('tours.noResultsHelp', "Try another city or message us on WhatsApp and we'll help.")}</p>
                            </div>
                        ) : (
                            <>
                                {showSuggest && uiFilters.search && (
                                    <SectionBoundary name="busqueda-nota"><SearchNote q={uiFilters.search} language={language} recoveredFrom={recoveredFrom} /></SectionBoundary>
                                )}
                                <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-5">
                                    {tours.map((tour, i) => (
                                        <div key={tour.id} onMouseEnter={() => setActiveId(tour.id)} onMouseLeave={() => setActiveId(null)}
                                            onClickCapture={logSearches ? () => logClick(((pagination.page ?? 1) - 1) * (pageInfo?.perPage ?? 20) + i + 1) : undefined}>
                                            {/* REQ-520: tarjeta única (TourCard queda sin uso, no se borra). */}
                                            <ExperienceCard card={fromCatalogTour(tour, { lang: language, highlight: highlights?.[tour.externalId]?.text, formato: cardExtras?.cardFormats?.[tour.id], priceLabel: cardExtras?.priceLabels?.[tour.id] ?? null, href: cardExtras?.cardHrefs?.[tour.id], freeCancel: cancelIds.has(tour.id) })} priority={i < 1 && (pagination.page ?? 1) === 1 && !ownView.total} deferPaint={i >= DEFER_PAINT_FROM} />
                                        </div>
                                    ))}
                                </div>

                                {pageInfo && pageInfo.totalPages > 1 && (
                                    <nav aria-label={ariaCopy(language).paginacion /* REQ-12361 */} className="mt-10 flex items-center justify-center gap-3">
                                        {(pagination.page || 1) <= 1 ? (
                                            <span aria-disabled="true" className="whitespace-nowrap rounded-xl border border-white/20 px-4 py-3 font-semibold text-white cursor-not-allowed opacity-40">← {t('pagination.previous')}</span>
                                        ) : (
                                            <a href={pageHref((pagination.page || 1) - 1)} onClick={goToPage((pagination.page || 1) - 1)} className="whitespace-nowrap rounded-xl border border-white/20 px-4 py-3 font-semibold text-white hover:border-[#008DFF]">← {t('pagination.previous')}</a>
                                        )}
                                        <span className="font-data px-2 text-xs uppercase tracking-[0.2em] text-[#A9B6D6]">
                                            {t('pagination.pageOf', 'Page {current} of {total}').replace('{current}', String(pageInfo.currentPage)).replace('{total}', String(pageInfo.totalPages))}
                                        </span>
                                        {(pagination.page || 1) >= pageInfo.totalPages ? (
                                            <span aria-disabled="true" className="whitespace-nowrap rounded-xl border border-white/20 px-4 py-3 font-semibold text-white cursor-not-allowed opacity-40">{t('pagination.next')} →</span>
                                        ) : (
                                            <a href={pageHref((pagination.page || 1) + 1)} onClick={goToPage((pagination.page || 1) + 1)} className="whitespace-nowrap rounded-xl border border-white/20 px-4 py-3 font-semibold text-white hover:border-[#008DFF]">{t('pagination.next')} →</a>
                                        )}
                                    </nav>
                                )}
                            </>
                        )}
                    </div>

                    {/* Mapa: con el botón Mapa/Lista en todos los anchos (REQ-11140) */}
                    <div className={`${view === 'map' ? 'block' : 'hidden'} lg:col-span-3 lg:col-start-2 xl:col-span-9 xl:col-start-auto`}>
                        <div className="h-[calc(100vh-180px)] xl:sticky xl:top-24 xl:h-[calc(100vh-112px)]">
                            {TOURS_MAP_SHOWS_ALL ? <WorldMap fill /> : <ToursMap pins={mapPins} activeId={activeId} />}
                        </div>
                    </div>
                </div>
                <ViewToggle
                    view={view}
                    onChange={(v) => {
                        setView(v);
                        if (v === 'map') needAllTrips(); // REQ-11307: los pines de los viajes salen de la lista completa
                        requestAnimationFrame(() => document.getElementById('tours-results')?.scrollIntoView({ behavior: 'smooth' }));
                    }}
                />
            </main>
        </div>
    );
}
