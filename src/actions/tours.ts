'use server';

import { isOrdenNoFreetourPrimero } from '@/tours/lib/orden-origen'; // REQ-11116
import { taxonomyFiltersEnabled } from '@/taxonomy/lib/filters';
import { loadTourHighlights } from '@/reviews/load';
import {
  getToursWithFilters,
  getToursFromCatalog,
  getTourById,
  getTourByExternalId,
  getCountriesWithTourCount,
  getCitiesWithTourCount,
  getToursMetadata,
  type TourFilters,
} from '@/lib/db/repositories/tour-repository';
import { freeTourClient } from '@/lib/api/freetour-client';
import type { PaginationParams } from '@/lib/db/pagination';
import { withRetry } from '@/tours/lib/d1-load';
import { cached, cacheKey, POLICY } from '@/cache/edge';
import { priceLabelsFor, type CardPriceLabels } from '@/tours/lib/price-label';
import { isPrimeraPiezaEnabled } from '@/tours/lib/menu';
import { cityNamesOf } from '@/taxonomy/lib/text';
import { cardFormatsFor } from '@/tours/lib/card-format';
import { loadFx } from '@/trips/public-load';
import { getDestinations } from '@/destinations/server';
import { canonicalHrefs } from '@/seo/lib/itemlist';
import { withFinalHref } from '@/tours/lib/card-sources';
import { loadFreeCancelIds } from '@/tours/card-cancel-load'; // REQ-11140
import { getD1 } from '@/lib/prisma';
import { loadCitiesFromApi } from '@/tours/cities-api'; // REQ-11285
import { cleanLang, cleanPagination, cleanTourFilters, cleanTourId } from '@/tours/lib/fetch-args'; // REQ-12264

/**
 * Serialize Prisma Decimals and Dates to plain values for client components
 */
function serializeDecimals<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  
  // Check if it's a Decimal by looking for toNumber method
  if (typeof obj === 'object' && 'toNumber' in obj && typeof obj.toNumber === 'function') {
    return obj.toNumber() as T;
  }
  
  // Convert Date to ISO string
  if (obj instanceof Date) {
    return obj.toISOString() as T;
  }
  
  if (Array.isArray(obj)) {
    return obj.map(serializeDecimals) as T;
  }
  
  if (typeof obj === 'object') {
    const serialized: Record<string, unknown> = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        serialized[key] = serializeDecimals(obj[key]);
      }
    }
    return serialized as T;
  }
  
  return obj;
}

/**
 * Fetch tours with filters and pagination
 */
export async function fetchTours(
  clientFilters: TourFilters = {},
  pagination: PaginationParams = {}
) {
  clientFilters = cleanTourFilters(clientFilters); // REQ-12264: solo campos conocidos, antes de la llave de caché
  pagination = cleanPagination(pagination);
  // T4 (REQ-413): la bandera la decide el servidor, nunca el cliente; apagada, ?formato= no filtra nada.
  const taxonomy = taxonomyFiltersEnabled(process.env as Record<string, string | undefined>);
  const filters: TourFilters = { ...clientFilters, taxonomy, formatos: taxonomy ? clientFilters.formatos ?? [] : [], temas: taxonomy ? clientFilters.temas ?? [] : [], atributos: taxonomy ? clientFilters.atributos ?? [] : [] }; // REQ-1421 / REQ-1422
  try {
    // REQ-032: caché compartida (L1+L2) con single-flight; REQ-029: reintento si D1 está saturada.
    const list = await cached(cacheKey('tours', { ...filters, ...pagination, ...(pagination.searchValue && { busqueda: 11825 }), v: 'temas-1421', tr: 11427 /* REQ-11427 REQ-11528: títulos con caída al español (la copia vieja trae tarjetas sin título en pt/fr/it/de) */, cancel: 11140 /* REQ-11140: la lista trae cardCancel;  REQ-1250: las filas traen el formato del índice; REQ-1421/1422: temas y atributos */, orden: isOrdenNoFreetourPrimero(process.env as Record<string, string | undefined>) /* REQ-11116 */ }), POLICY.toursList, async () => {
      const result = await withRetry(() => getToursFromCatalog(filters, pagination));
      // REQ-11140: «Cancelación gratis» de cada tarjeta, dentro de la caché del listado (no suma lecturas por visita).
      const cardCancel = await loadFreeCancelIds(getD1() as never, result.data.map((t) => t.id), process.env as Record<string, string | undefined>);
      return JSON.parse(JSON.stringify(serializeDecimals({ ...result, cardCancel })));
    });
    type Row = { id: string; priceValue?: number | string; priceCurrency?: string; categoryId?: number; durationMinutes?: number | null; providerId?: string; translations?: { title?: string }[]; formato?: string; city?: { translations?: unknown } };
    const rows = ((list as { data?: Row[] }).data ?? []);
    // REQ-522: formato de la taxonomía de cada tarjeta, calculado aquí (el diccionario no viaja al navegador).
    // REQ-548: si la fila trae el formato del índice del catálogo (el que filtran los chips), ese manda.
    const cardFormats = { ...cardFormatsFor(rows.map((t) => ({ id: t.id, categoryId: t.categoryId, price: t.priceValue, durationMinutes: t.durationMinutes, providerId: t.providerId, titles: (t.translations ?? []).map((x) => x.title), cities: cityNamesOf(t.city?.translations) }))), ...Object.fromEntries(rows.filter((t) => t.formato).map((t) => [t.id, t.formato as string])) };
    // REQ-170: con PRIMERA_PIEZA_ENABLED, EUR + «aprox. MXN» de cada tarjeta, armado aquí (servidor, idioma fijo; INC-001).
    if (!isPrimeraPiezaEnabled(process.env.PRIMERA_PIEZA_ENABLED)) return { ...list, cardFormats };
    // REQ-668 (Gate 3): ficha final de cada tarjeta (sin el 301 de /tours/{id}); si el árbol falla, sin resolver.
    const resolve = canonicalHrefs(await getDestinations().catch(() => null));
    const fin = withFinalHref(resolve);
    const cardHrefs: Record<string, string> = Object.fromEntries(rows.map((t) => [t.id, fin(t).href]));
    const paid = rows.filter((t) => Number(t.priceValue ?? 0) > 0);
    const rates = paid.length ? await loadFx().catch(() => null) : null;
    const priceLabels: CardPriceLabels = priceLabelsFor(paid.map((t) => ({ id: t.id, price: t.priceValue, currency: t.priceCurrency, providerId: t.providerId })), rates, filters.language ?? 'en'); // REQ-11427 REQ-11528: el idioma tal cual (la lib formatea cifras es/en y textos en 6 idiomas)
    return { ...list, priceLabels, cardFormats, cardHrefs };
  } catch (error) {
    console.error('Error fetching tours:', error);
    throw new Error('Failed to fetch tours');
  }
}

/**
 * Fetch a single tour by ID
 */
export async function fetchTourById(tourId: string, language: string = 'en') {
  const id = cleanTourId(tourId); // REQ-12264
  if (!id) return null;
  tourId = id; language = cleanLang(language);
  try {
    return await cached(cacheKey('tour', { tourId, language }), POLICY.tourDetail, async () => { // REQ-032
      const result = await withRetry(() => getTourById(tourId, language));
      return JSON.parse(JSON.stringify(serializeDecimals(result)));
    });
  } catch (error) {
    console.error('Error fetching tour:', error);
    throw new Error('Failed to fetch tour');
  }
}

/**
 * Fetch a single tour by external ID
 */
export async function fetchTourByExternalId(externalId: number, language: string = 'en') {
  try {
    const result = await getTourByExternalId(externalId, language);
    const serialized = serializeDecimals(result);
    return JSON.parse(JSON.stringify(serialized));
  } catch (error) {
    console.error('Error fetching tour by external ID:', error);
    throw new Error('Failed to fetch tour');
  }
}

/**
 * Fetch countries with tour count for filters
 */
export async function fetchCountries(language: string = 'en') {
  try {
    // REQ-029/REQ-032: los países casi no cambian; caché compartida de 1 día.
    // REQ-11412: una sola copia para los 6 idiomas (`getCountriesWithTourCount` no usa el idioma: trae todas las traducciones);
    // antes se rearmaba por idioma: GROUP BY de ~9.8 mil filas × 309 al día = 3 M filas.
    const result = await cached(cacheKey('countries', { v: 'iso-1265' /* REQ-1265 */ }), POLICY.catalogo /* REQ-11454: solo cambia con el sync diario */, () => withRetry(() => getCountriesWithTourCount(language)), { swr: true });
    const serialized = serializeDecimals(result);
    return JSON.parse(JSON.stringify(serialized));
  } catch (error) {
    console.error('Error fetching countries:', error);
    throw new Error('Failed to fetch countries');
  }
}

/**
 * Fetch cities with tour count for filters
 */
export async function fetchCities(countryId?: number, language: string = 'en') {
  try {
    const result = await getCitiesWithTourCount(countryId, language);
    const serialized = serializeDecimals(result);
    return JSON.parse(JSON.stringify(serialized));
  } catch (error) {
    console.error('Error fetching cities:', error);
    throw new Error('Failed to fetch cities');
  }
}

/**
 * Fetch cities directly from FreeTour API
 * REQ-11285 (revisión de seguridad 11-12-2026): acción pública. Solo países del catálogo, id entero y respuesta en caché
 * 1 h por país; antes cualquiera podía pedir a FREETOUR con nuestras credenciales cualquier id (o ruta) sin límite.
 */
export async function fetchCitiesFromAPI(countryId: number, language: string = 'en') {
  try {
    // REQ-11285
    return await loadCitiesFromApi(countryId, language, {
      knownCountryIds: async () => ((await fetchCountries('es')) as { id: number }[]).map((c) => c.id),
      fetchCities: (id) => freeTourClient.fetchCities(id),
      cache: (key, load) => cached(key, POLICY.countries, load),
    });
  } catch (error) {
    console.error('Error fetching cities from API:', error);
    throw new Error('Failed to fetch cities');
  }
}

/**
 * Get tours metadata (last sync, total count, etc.)
 */
export async function fetchToursMetadata() {
  try {
    return await cached('tours-metadata', POLICY.metadata, () => withRetry(() => getToursMetadata())); // REQ-029/REQ-030
  } catch (error) {
    console.error('Error fetching tours metadata:', error);
    return {
      lastUpdated: null,
      totalTours: 0,
      syncStatus: 'error',
    };
  }
}

// REQ-11001 (auditoría 4-12-2026, H01): aquí había `syncTours()`. Por estar en un archivo 'use server' cualquiera
// podía dispararla sin sesión (escribía el catálogo en D1 y gastaba cuota de FREETOUR). El sync corre solo desde
// el cron del Worker (sync blindado) y desde `src/scripts/sync-tours.ts`, que llaman a `syncToursFromAPI` directo.


/** Frases destacadas de reseñas reales para las tarjetas de la lista de tours. */
export async function fetchTourHighlights(tourExternalIds: number[], language: string = 'es') {
  const ids = tourExternalIds.filter((n) => Number.isInteger(n) && n > 0).slice(0, 50);
  language = cleanLang(language, 'es'); // REQ-12264
  const unique = [...new Set(ids)].sort((a, b) => a - b);
  // REQ-032: caché compartida 1 h (la consulta de reseñas leía ~39 mil filas por llamada).
  return cached(cacheKey('highlights', { ids: unique.join(','), language }), { ttlSec: 3600, staleSec: 86400 },
    () => withRetry(() => loadTourHighlights(unique, language)));
}
