// REQ-3498: caché de páginas dentro del Worker. I/O con dependencias inyectadas (Cache API y el sitio).
// REQ-10956 (INC-030, gate B): pasados los 5 min la copia sale al instante como STALE y se renueva en segundo plano,
// así un render lento o un 5xx del sitio (como el de `/en` en frío) no llega al visitante ni al bot mientras haya copia.
import { workerCacheKey, isStorable, toStored, toClient, storedState } from './lib/worker-cache';
import { stripEdgeCacheUnlessOk } from './lib/edge-cache';

export type PageCache = { match(key: string): Promise<Response | undefined>; put(key: string, res: Response): Promise<void> };
export type WaitCtx = { waitUntil(p: Promise<unknown>): void };
/** REQ-10971: `build` es el id de la versión del Worker (CF_VERSION_METADATA); vacío en local. */
export type ServeOptions = { now?: () => number; build?: string };

/** Una sola renovación por llave e isolate a la vez (varias visitas STALE seguidas no multiplican el render). */
const refreshing = new Map<string, number>();
const REFRESH_GUARD_MS = 60_000;

async function renderAndStore(key: string, origin: () => Promise<Response>, cache: PageCache, now: number): Promise<Response> {
  const res = stripEdgeCacheUnlessOk(await origin());
  if (isStorable(res)) await cache.put(key, toStored(res.clone(), now)).catch((e) => console.error('[cache] put falló', e));
  return res;
}

function refreshInBackground(key: string, origin: () => Promise<Response>, cache: PageCache, ctx: WaitCtx, now: number): void {
  const started = refreshing.get(key);
  if (started !== undefined && now - started < REFRESH_GUARD_MS) return;
  refreshing.set(key, now);
  ctx.waitUntil(
    renderAndStore(key, origin, cache, now)
      .then((res) => { if (res.status !== 200) console.warn(`[cache] renovación de ${key} → ${res.status}; se queda la copia de respaldo`); })
      .catch((e) => console.error('[cache] renovación falló; se queda la copia de respaldo', e))
      .finally(() => { if (refreshing.get(key) === now) refreshing.delete(key); }),
  );
}

export async function serveWithCache(request: Request, origin: () => Promise<Response>, cache: PageCache, ctx: WaitCtx, opts: ServeOptions = {}): Promise<Response> {
  const now = (opts.now ?? Date.now)();
  const key = workerCacheKey(request, opts.build ?? '');
  if (key) {
    try {
      const hit = await cache.match(key);
      if (hit) {
        const state = storedState(hit, now);
        if (state === 'fresh') return toClient(hit, 'HIT');
        if (state === 'stale') {
          refreshInBackground(key, origin, cache, ctx, now);
          return toClient(hit, 'STALE');
        }
      }
    } catch (e) {
      console.error('[cache] match falló; sigue sin caché', e);
    }
  }
  const res = stripEdgeCacheUnlessOk(await origin());
  if (!key || !isStorable(res)) return res;
  ctx.waitUntil(cache.put(key, toStored(res.clone(), now)).catch((e) => console.error('[cache] put falló', e)));
  return toClient(res, 'MISS');
}
