import { conNombresUnidos } from '@/destinations/lib/ciudades-unidas';
import { getD1 } from '@/lib/prisma';
import { cityNamesOf } from '@/taxonomy/lib/text';
import { cached, cacheKey, POLICY } from '@/cache/edge';
import { withRetry } from '@/tours/lib/d1-load';
import { toEntry, CATALOG_SHAPE, CATALOG_VERSION, type CatalogEntry } from './lib/query';
import { catalogClassifier, catalogFacets } from '@/taxonomy/lib/publish';
import { DEFAULT_DICTIONARY, DEFAULT_MAPPINGS } from '@/taxonomy/data';
import { DEFAULT_GATES } from '@/taxonomy/lib/gates';
import { STORED_JOIN, STORED_SELECT, storedFromRow } from '@/taxonomy/lib/stored';
import { storedReadVersion } from '@/taxonomy/stored-read';
import { catalogExperiencesTotal } from '@/tours/lib/available-catalog';
import { readPaged } from './lib/paged-read';
import { placeNamesMap, withPlaceNames } from './lib/place-names';
import { idiomaCatalogo } from './lib/idioma';

/**
 * REQ-035: índice compacto del catálogo por idioma. Una sola consulta (JOIN, sin parámetros por id)
 * cada 30 min por centro de datos; si D1 falla se sirve la copia anterior hasta 1 día.
 */
// REQ-11445: con «guardar,leer» la misma consulta trae la clasificación guardada (0046) con un LEFT JOIN por llave primaria.
const sqlFor = (stored: boolean) => `
SELECT ${stored ? `${STORED_SELECT}, ` : ''}t.id, t.providerId, t.cityId, t.countryId, t.categoryId, t.priceValue, t.rating, t.reviewsNumber, t.durationMinutes,
       t.createdAt, t.updatedAt, t.guideLanguages, t.departureDates, t.departuresSyncedAt, tr.title, tr.brief
FROM Tour t
LEFT JOIN TourTranslation tr ON tr.tourId = t.id AND tr.language = ?1${stored ? `
${STORED_JOIN('t')}` : ''}
WHERE +t.isActive = 1 AND t.id > ?2 -- REQ-11399: «+» = recorre la llave primaria en orden (sin ordenar en temporal); ~4k filas leídas por página
ORDER BY t.id
LIMIT ?3`; // REQ-11399: por páginas con llave (ver lib/paged-read.ts)
// REQ-11454: ciudad y país se leen una vez por armado (antes, un JOIN por fila: ~2,000 de ~4,890 filas por página).
const CITY_NAMES_SQL = 'SELECT id, translations FROM City';
const COUNTRY_NAMES_SQL = 'SELECT id, translations FROM Country';

export function loadCatalog(language: string): Promise<CatalogEntry[]> {
  language = idiomaCatalogo(language); // REQ-12233
  // REQ-058: la firma de forma invalida la caché cuando cambian los campos del índice
  // T4: v3 agrega el formato de la taxonomía a cada entrada (lo usa /tours solo con TAXONOMY_FILTERS_ENABLED).
  const storedVersion = storedReadVersion(process.env as Record<string, string | undefined>); // REQ-11445
  const SQL = sqlFor(!!storedVersion);
  return cached(cacheKey('catalog', { language, v: CATALOG_VERSION, shape: CATALOG_SHAPE }) /* REQ-10993: v7 = fechas en una cadena (historial en CATALOG_VERSION) */, POLICY.catalogo /* REQ-11412; REQ-11454: 1 día */, () =>
    withRetry(async () => {
      const db = getD1() as unknown as { prepare(s: string): { bind(...v: unknown[]): { all(): Promise<{ results: Record<string, unknown>[] }> } } };
      const classify = catalogClassifier(DEFAULT_DICTIONARY, DEFAULT_MAPPINGS, DEFAULT_GATES, { storedVersion }); // REQ-11445
      // REQ-11399 (INC-035): páginas de 1,000 filas; cada una se vuelve entradas y se suelta antes de pedir la siguiente.
      const [cityRows, countryRows] = await Promise.all([db.prepare(CITY_NAMES_SQL).bind().all(), db.prepare(COUNTRY_NAMES_SQL).bind().all()]); // REQ-11454
      const cities = placeNamesMap(cityRows.results), countries = placeNamesMap(countryRows.results);
      const fetchPage = async (afterId: string, limit: number) => (await db.prepare(SQL).bind(language, afterId, limit).all()).results;
      return readPaged(fetchPage, (page) => withPlaceNames(page, cities, countries).map((r) => {
        const entry = toEntry({ ...r, cityTr: conNombresUnidos(Number(r.cityId), cities) }, language); // REQ-12336
        const c = classify({ id: String(r.id), providerId: r.providerId == null ? null : String(r.providerId) /* REQ-3502 */, categoryId: r.categoryId === null ? null : Number(r.categoryId), price: r.priceValue === null ? null : Number(r.priceValue), durationMinutes: r.durationMinutes === null ? null : Number(r.durationMinutes), title: String(r.title ?? ''), cities: cityNamesOf(r.cityTr), languages: entry.languages, ...(storedVersion ? { stored: storedFromRow(r), updatedAt: r.updatedAt == null ? null : String(r.updatedAt) } : {}) }); // REQ-1253; REQ-11445
        return { ...entry, formato: c.formato, ...catalogFacets(c) }; // REQ-1421 / REQ-1422
      }));
    }),
    // REQ-11076 (INC-032): vencido (> 30 min) pero dentro del día, el índice se sirve de la copia de L2 (parse de ~12 MB,
    // 2–7 s) y se recarga de D1 (11–18 s, ~57 MB de pico) en segundo plano, una reconstrucción a la vez por isolate:
    // el primer `/tours` tras promover ya no carga D1 en la respuesta ni se encima con el árbol de destinos (REQ-1359).
    { swr: true },
  );
}

/**
 * REQ-11249 (11-12-2026): el inicio solo necesita UN número del catálogo (tours de Experiencias). Antes armaba el índice
 * completo (~12 MB de JSON, ~18 MB parseado, ~57 MB de pico al recargar de D1) junto con el inicio y el árbol de destinos,
 * y el isolate moría con «Worker exceeded memory limit» (503 en `/` y `/en`, tail del 11-12 19:01–19:02 UTC).
 * Ahora el total vive en su propia llave chica (familia `catalogTotal`, en KV para todos los centros de datos) y solo se
 * recalcula, en segundo plano, cuando vence (1 h; la copia sirve hasta 7 días). El catálogo se sincroniza una vez al día.
 */
export function loadCatalogTotal(language: string, taxonomy: boolean): Promise<number> {
  language = idiomaCatalogo(language); // REQ-12233
  return cached(cacheKey('catalogTotal', { language, taxonomy, v: CATALOG_VERSION }), { ttlSec: 3600, staleSec: 7 * 86400 },
    () => loadCatalog(language).then((e) => catalogExperiencesTotal(e, taxonomy)), { swr: true });
}
