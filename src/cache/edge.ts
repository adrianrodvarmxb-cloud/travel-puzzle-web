import { getCloudflareContext } from '@opennextjs/cloudflare';
import { createSharedCache, type L2Store, type CachePolicy, type StaleOptions } from './lib/shared-cache';
import { L1_LIMITS } from './lib/l1-limits';
import { createTieredL2 } from './lib/tiered-l2';
import { lazyCacheKv } from './kv-binding';

/**
 * REQ-032: caché compartida real. L2 = Cache API de Cloudflare (por centro de datos, sin costo y
 * sin tocar D1). Fuera de Workers (build, tests) no hay `caches.default` y se usa solo L1.
 */
const BASE = 'https://cache.travelpuzzle.internal/';

function cloudflareL2(): L2Store {
  const store = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  if (!store) return { get: async () => null, put: async () => {} };
  return {
    async get(key) {
      const res = await store.match(BASE + encodeURIComponent(key));
      if (!res) return null;
      return { at: Number(res.headers.get('x-stored-at') || 0), body: await res.text() };
    },
    async put(key, value, maxAgeSec) {
      await store.put(BASE + encodeURIComponent(key), new Response(value.body, {
        headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${maxAgeSec}`, 'x-stored-at': String(value.at) },
      }));
    },
  };
}

const onCacheError = (where: string, err: unknown) => console.warn(`[cache] ${where}:`, err instanceof Error ? err.message : err);

const shared = createSharedCache({
  // REQ-11002: Cache API local + KV global para las familias pesadas (todos los centros de datos ven la misma copia).
  l2: createTieredL2({ local: cloudflareL2(), global: lazyCacheKv(), onError: onCacheError }),
  onError: (where, err) => console.warn(`[cache] ${where}:`, err instanceof Error ? err.message : err),
  l1Limits: L1_LIMITS, // REQ-10994 (INC-032): un índice del catálogo por isolate
});

/** Políticas (segundos). El catálogo se sincroniza una vez al día; 5–60 min es seguro. */
export const POLICY = {
  toursList: { ttlSec: 300, staleSec: 3600 },
  /** REQ-11454: viajes del sitemap (558 filas × 458 al día con 5 min). */
  sitemapViajes: { ttlSec: 3600, staleSec: 6 * 3600 },
  /**
   * REQ-11531 (prueba de carga de la nota en Milenio, 18-12-2026): la disponibilidad en vivo de los proveedores (FREETOUR,
   * Big Bus) iba al proveedor en cada visita a la ficha. 1 minuto compartido: en un pico, una llamada por ficha y minuto, no
   * una por visitante. Sin copia vencida: la reserva vuelve a confirmar con el proveedor, como en los referentes.
   */
  disponibilidad: { ttlSec: 60, staleSec: 0 },
  /**
   * REQ-11776 (issue #1648): índice de tours de la búsqueda de Mila. Con 5 min y por centro de datos, la primera búsqueda lo
   * armaba de D1 (~39 mil filas, 2–5 s) y Mila corta a los 3.5 s. 3 h en KV y la vencida se sirve hasta cumplir 1 día
   * (el precio que cita Mila se lee aparte, al momento).
   */
  agenteTours: { ttlSec: 3 * 3600, staleSec: 21 * 3600 },
  tourDetail: { ttlSec: 600, staleSec: 6 * 3600 },
  countries: { ttlSec: 3600, staleSec: 24 * 3600 },
  /**
   * REQ-11412 (reporte de D1 del 16-12-2026, run 49861235053): el total de tours activos (`getToursMetadata`, COUNT de ~9.8 mil
   * filas) se rearmaba cada 10 min en cada centro de datos: 453 veces al día = 4.5 M filas. 3 h y en KV global; el catálogo
   * se sincroniza una vez al día. La copia vencida sirve 1 día como antes.
   */
  /** REQ-11454 (PO, 20-12-2026, tarjeta «Una vez al día»): 24 h; un título traducido puede tardar hasta 1 día. */
  metadata: { ttlSec: 86400, staleSec: 86400 },
  /**
   * REQ-11412: el inicio (y sus carruseles) se rearma de D1 cada 30 min, no cada 5: cada rearmado lee ~61 mil filas
   * (candidatas por proveedor) y corría ~960 veces al día (~58 M filas). El catálogo se sincroniza una vez al día.
   */
  home: { ttlSec: 1800, staleSec: 6 * 3600 },
  /**
   * REQ-11412 (reporte de D1 del 17-12-2026, run 49991377645): las candidatas sin idioma del inicio (`homeTourCandidates`,
   * 60,647 filas por lectura) seguían en 150 rearmados al día (9.1 M filas) con 30 min: KV es global pero sin candado y cada
   * vencimiento lo rearman varios centros de datos. Candidatas, cifras y geo solo cambian con el sync diario del catálogo:
   * 3 h y la copia vencida sirve 1 día. El HTML del inicio (`home`) sigue en 30 min.
   */
  /** REQ-11454 (PO, 20-12-2026, tarjeta «Una vez al día»): 24 h; un título traducido puede tardar hasta 1 día. */
  homeCatalogo: { ttlSec: 86400, staleSec: 86400 },
  /**
   * REQ-11454 (reporte de D1 del 17-12-2026, run 50067639290): ciudades de los complementos en modo solicitud (Big Bus…),
   * sin caché: 6,042 lecturas al día de Trip + Agency (3.4 M filas). La copia vencida sirve 6 h.
   * 3 h y no 30 min (reporte del 21-12-2026: 762 lecturas = 0.43 M), igual que el árbol de destinos donde se anuncian.
   */
  companionCities: { ttlSec: 3 * 3600, staleSec: 6 * 3600 },
  /**
   * REQ-11412: árbol de destinos (`getDestinations`): cada armado lee ~37 mil filas (todos los tours listados con sus
   * títulos) y con 5 min corría ~1,470 veces al día (~55 M filas). 30 min; la copia vencida sirve 1 h como antes.
   * REQ-11454 (reporte de D1 del 15-12-2026, run 49449452531): con 30 min seguía en 242 armados al día (37,589 filas cada
   * uno = 9.1 M/día): KV es global pero sin candado, así que al vencer lo rearman ~5 centros de datos a la vez. 3 h; el
   * catálogo se sincroniza una vez al día y la ficha, /tours y el inicio no dependen de este árbol.
   */
  destinos: { ttlSec: 3 * 3600, staleSec: 3600 },
  /**
   * REQ-11412 (reporte de D1 del 16-12-2026, run 49861235053): el índice del catálogo de /tours (`loadCatalog`, por idioma)
   * se rearmaba cada 30 min: páginas de ~4.9 mil filas leídas (Tour + traducción + ciudad + país + clasificación guardada)
   * × ~2,160 al día = ~9.8 M filas. 3 h, como el árbol de destinos (REQ-11454): el catálogo se sincroniza una vez al día y
   * las filas de cada página (precio, título, imagen) se siguen leyendo de D1 en cada listado. La copia vencida sirve 1 día.
   */
  /** REQ-11454 (PO, 20-12-2026, tarjeta «Una vez al día»): 24 h; un título traducido puede tardar hasta 1 día. */
  catalogo: { ttlSec: 86400, staleSec: 86400 },
  /**
   * REQ-11454 (reporte de D1 del 19-12-2026, run 50489204913): ids de la búsqueda FTS (TourSearch MATCH, 12,127 filas por
   * consulta × 909 al día = 11 M con 5 min). El índice solo se rehace con el sync diario; las filas del listado (precio,
   * disponibilidad) se siguen leyendo con `toursList`.
   */
  /** REQ-11454 (PO, 20-12-2026, tarjeta «Una vez al día»): 24 h; un título traducido puede tardar hasta 1 día. */
  busqueda: { ttlSec: 86400, staleSec: 86400 },
  /** REQ-306: ficha de viaje propio; corta para que una edición del gestor se vea pronto. */
  ownTrip: { ttlSec: 120, staleSec: 6 * 3600 },
} satisfies Record<string, CachePolicy>;

/** REQ-1359: waitUntil de la petición en curso (fuera de un Worker, ninguno: se espera la carga como antes). */
export function backgroundOf(): StaleOptions['background'] {
  try {
    const { ctx } = getCloudflareContext();
    return ctx && typeof ctx.waitUntil === 'function' ? (job) => ctx.waitUntil(job) : undefined;
  } catch {
    return undefined;
  }
}

export function cached<T>(key: string, policy: CachePolicy, load: () => Promise<T>, stale?: Omit<StaleOptions, 'background'>): Promise<T> {
  // REQ-1359: con llaves anteriores declaradas, la primera petición tras un cambio de versión sirve la copia anterior.
  // REQ-11076 (INC-032): con `swr`, la copia vencida de la misma llave se sirve y se rearma en segundo plano.
  return shared.get(key, policy, load, stale?.previousKeys?.length || stale?.swr ? { ...stale, background: backgroundOf() } : {});
}
export { cacheKey } from './lib/shared-cache';
