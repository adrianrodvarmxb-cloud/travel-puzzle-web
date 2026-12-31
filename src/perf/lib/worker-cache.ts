// REQ-3498: reglas puras de la caché de páginas dentro del Worker (Cache API). Gates B y C en docs/gates-cache-html.md.
import { edgeCacheHeader, EDGE_CACHE_HEADER } from './edge-cache';

const NEXT_INTERNAL = ['rsc', 'next-router-prefetch', 'next-router-state-tree', 'next-action'];
// REQ-12234: encabezados internos de Next/OpenNext que cambian la respuesta y no van en la llave.
const INTERNAL_PREFIX = /^(x-middleware-|x-next|x-now-|x-matched-path|next-)/;
const NOT_PAGES = ['/_next/', '/cdn-cgi/'];
const BROWSER_NO_STORE = 'private, no-cache, no-store, max-age=0, must-revalidate';
/** Gate B: 5 minutos fresca. */
export const FRESH_SEC = 300;
/** REQ-10956 (INC-030, gate B «renovarla sin esperar»): después, hasta 1 día como copia de respaldo mientras se renueva en segundo plano. */
export const STALE_SEC = 86400;
/** La Cache API conserva la copia fresca + respaldo; la frescura la decide `storedState` con `x-tp-stored-at`. */
const STORED_CACHE_CONTROL = `public, max-age=${FRESH_SEC + STALE_SEC}`;
export const STORED_AT_HEADER = 'x-tp-stored-at';
export type CacheStatus = 'HIT' | 'MISS' | 'STALE';
export type StoredState = 'fresh' | 'stale' | 'expired';

export function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i <= 0) continue;
    out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

/** REQ-10971 (INC-031): parámetro de la llave con la versión del Worker; nunca llega al sitio (la llave no es la petición). */
export const BUILD_PARAM = '__tpv';

/**
 * Llave de la Cache API (URL + idioma de la cookie), o null si esta petición no usa la caché.
 * REQ-10971 (INC-031): con `build` (id de la versión del Worker), la llave lo lleva en la query, así una copia de respaldo
 * de la versión anterior (que apunta a chunks `_next/static` que ya no existen) nunca se sirve desde la versión nueva.
 */
export function workerCacheKey(request: Request, build: string = ''): string | null {
  if (request.method !== 'GET') return null;
  if (NEXT_INTERNAL.some((h) => request.headers.has(h)) || [...request.headers.keys()].some((h) => INTERNAL_PREFIX.test(h))) return null;
  const url = new URL(request.url);
  if (NOT_PAGES.some((p) => url.pathname.startsWith(p))) return null;
  const cookies = parseCookies(request.headers.get('cookie'));
  if (!edgeCacheHeader({ method: 'GET', pathname: url.pathname, cookieNames: Object.keys(cookies) })) return null;
  url.hash = '';
  url.searchParams.delete(BUILD_PARAM);
  if (build) url.searchParams.set(BUILD_PARAM, build);
  // REQ-12267: solo un idioma del sitio entra a la llave, leído como lo lee Next (decodificado).
  let lang = cookies.preferredLanguage ?? '';
  try { lang = decodeURIComponent(lang); } catch { lang = ''; }
  return `${url.toString()}#tp-lang=${['es', 'en', 'pt', 'de', 'fr', 'it'].includes(lang) ? lang : ''}`;
}

/** Solo un 200 que el sitio marcó como guardable y sin Set-Cookie. */
export function isStorable(res: Response): boolean {
  return res.status === 200 && res.headers.has(EDGE_CACHE_HEADER) && !res.headers.has('set-cookie');
}

/** Copia para la Cache API: fresca 5 min y de respaldo hasta 1 día, con su hora; sin la marca del borde. */
export function toStored(res: Response, now: number = Date.now()): Response {
  const out = new Response(res.body, res);
  out.headers.set('cache-control', STORED_CACHE_CONTROL);
  out.headers.set(STORED_AT_HEADER, String(now));
  out.headers.delete(EDGE_CACHE_HEADER);
  return out;
}

/**
 * REQ-10956: estado de una copia guardada. `fresh` sale como HIT; `stale` sale al instante como STALE y se renueva en
 * segundo plano; `expired` no sirve. Una copia sin hora (guardada por la versión anterior, que vivía 5 min) cuenta como fresca.
 */
export function storedState(res: Response, now: number = Date.now()): StoredState {
  const at = Number(res.headers.get(STORED_AT_HEADER));
  if (!Number.isFinite(at) || at <= 0) return 'fresh';
  const age = now - at;
  if (age < FRESH_SEC * 1000) return 'fresh';
  if (age < (FRESH_SEC + STALE_SEC) * 1000) return 'stale';
  return 'expired';
}

/** Lo que recibe el navegador: nunca guardable en su lado; `x-tp-cache` dice si salió de la caché (HIT, MISS o STALE). */
export function toClient(res: Response, status: CacheStatus): Response {
  const out = new Response(res.body, res);
  out.headers.set('cache-control', BROWSER_NO_STORE);
  out.headers.delete(EDGE_CACHE_HEADER);
  out.headers.delete(STORED_AT_HEADER);
  out.headers.set('x-tp-cache', status);
  return out;
}
