/**
 * REQ-032 (INC-003): caché en dos niveles para que el tráfico no llegue a D1.
 *  L1: memoria del isolate, con single-flight (N peticiones simultáneas = 1 consulta).
 *  L2: caché compartida del centro de datos (Cache API de Cloudflare), inyectada.
 *  stale-while-error: si la base falla, se sirve la última copia buena dentro de `staleSec`.
 *  REQ-10987 (INC-030): si otra petición ya está cargando la llave y la espera corta vence, se sirve la copia
 *  vencida (L1, L2 o versión anterior) o se sigue esperando esa misma carga; nunca una estampida de cargas a D1.
 *  REQ-10989 (INC-030): esa copia vencida se lee de L2 y se parsea UNA sola vez por isolate (queda en L1 y la búsqueda
 *  es single-flight por llave): N visitantes comparten el mismo objeto, no N copias del árbol en memoria.
 *  REQ-10994 (INC-032): tope de L1 por familia de llave (`l1Limits`, el prefijo antes de «?»): la familia `catalog`
 *  guarda UN índice por isolate; al entrar otro idioma sale el menos usado (LRU). Sin tope, una familia no se desaloja.
 * Puro: el almacén L2 y el reloj se inyectan.
 */
export interface L2Store {
  get(key: string): Promise<{ at: number; body: string } | null>;
  put(key: string, value: { at: number; body: string }, maxAgeSec: number): Promise<void>;
  /**
   * REQ-10987 (18-12-2026): candado global de recarga. true = este isolate puede rearmar la llave de la base; false =
   * otro la está rearmando. Opcional: sin él, todo igual que antes.
   */
  lease?(key: string, ttlSec: number): Promise<boolean>;
  /**
   * REQ-11454: la copia global sin pasar por la local del centro de datos (que puede tener hasta 5 min). null si no hay o
   * si la llave no es global. Opcional: sin él, todo igual que antes.
   */
  getGlobal?(key: string): Promise<{ at: number; body: string } | null>;
}
/** REQ-10987: cuánto dura el candado global (KV pide 60 s como mínimo). */
const LEASE_SEC = 60;
export interface CachePolicy { ttlSec: number; staleSec: number }
/**
 * REQ-1359: copia anterior mientras se arma la nueva (stale-while-revalidate al cambiar la versión de la llave).
 * Solo actúa si hay `background` (waitUntil del Worker); sin él, todo igual que antes.
 */
export interface StaleOptions {
  /** Llaves de versiones anteriores (la más nueva primero). */
  previousKeys?: string[];
  /** ¿La copia anterior tiene la forma que el código de hoy sabe pintar? */
  accept?: (value: unknown) => boolean;
  /** waitUntil: la reconstrucción sigue después de responder. */
  background?: (job: Promise<unknown>) => void;
  /**
   * REQ-11076 (INC-032): stale-while-revalidate de la propia llave. Vencida (más de `ttlSec`) pero dentro de
   * `staleSec`, se sirve la copia que haya (L1 o L2) y la nueva se arma en segundo plano, como REQ-1359 con la versión
   * anterior. Solo actúa con `background`; sin él (build, tests), se espera la carga como hoy.
   */
  swr?: boolean;
}

/** REQ-12264: un valor con «&» o «=» no puede hacerse pasar por otra llave. */
const esc = (s: string) => s.replace(/[%&=]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);

export function cacheKey(prefix: string, parts: Record<string, unknown>): string {
  const clean = Object.keys(parts).sort().filter((k) => parts[k] !== undefined && parts[k] !== null && parts[k] !== "")
    .map((k) => `${esc(k)}=${esc(typeof parts[k] === "object" ? JSON.stringify(parts[k]) : String(parts[k]))}`);
  return `${prefix}?${clean.join("&")}`;
}

/** REQ-12264: tope de las familias sin tope propio (fichas, listados…). */
// REQ-11399: de 200 a 40 (fichas en 503 por memoria el 1-1-2027). Lo que sale de L1 se relee de L2, sin tocar D1.
export const L1_DEFAULT = 40;

export function createSharedCache(deps: {
  l2: L2Store; now?: () => number; onError?: (where: string, err: unknown) => void;
  /** REQ-036: cuánto espera un visitante la consulta que ya lanzó otro antes de buscar una copia vencida. */
  waitMs?: number; delay?: (ms: number) => Promise<void>;
  /**
   * REQ-10987 (INC-030): tope largo, contado desde que empezó la consulta en curso. Sin copia vencida que servir,
   * el visitante sigue esperando esa misma consulta hasta este tope; solo pasado este hace la suya (una promesa
   * colgada de otra petición no detiene al sitio). Nunca N cargas de D1 a la vez por la misma llave.
   */
  maxWaitMs?: number;
  /**
   * REQ-10994 (INC-032): cuántas llaves de cada familia (prefijo antes de «?») caben en L1 a la vez. Sin entrada, sin tope.
   * El índice del catálogo pesa ~18 MB por idioma parseado: sin tope, 6 idiomas en un isolate = «Worker exceeded memory».
   */
  l1Limits?: Record<string, number>;
}) {
  const now = deps.now ?? (() => Date.now());
  const log = deps.onError ?? (() => {});
  const waitMs = deps.waitMs ?? 1500;
  const maxWaitMs = deps.maxWaitMs ?? 20_000;
  const delay = deps.delay ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const l1 = new Map<string, { at: number; value: unknown; used: number }>();
  const l1Limits = deps.l1Limits ?? {};
  let tick = 0; // REQ-10994: orden de uso (LRU), independiente del reloj inyectado
  const familyOf = (key: string) => { const i = key.indexOf('?'); return i < 0 ? key : key.slice(0, i); };
  /** REQ-10994: guarda en L1 y, si la familia rebasa su tope, desaloja las llaves menos usadas de esa familia. */
  function l1set(key: string, entry: { at: number; value: unknown }) {
    l1.set(key, { ...entry, used: ++tick });
    const family = familyOf(key);
    const limit = l1Limits[family] ?? L1_DEFAULT; // REQ-12264: ninguna familia crece sin tope
    const siblings = [...l1.entries()].filter(([k]) => familyOf(k) === family).sort((a, b) => a[1].used - b[1].used);
    // REQ-12264
    for (let i = 0; i < siblings.length - limit; i++) { l1.delete(siblings[i][0]); log('l1-evicted', siblings[i][0]); }
  }
  /** REQ-10994: lectura de L1 que marca la llave como usada (para el LRU del tope). */
  function l1hit(key: string) {
    const mem = l1.get(key);
    if (mem) mem.used = ++tick;
    return mem;
  }
  // REQ-036 (INC-003): en Workers una promesa creada por otra petición puede no resolverse nunca
  // ("A promise was resolved ... from a different request context"); por eso se espera con tope.
  const inflight = new Map<string, { at: number; job: Promise<unknown> }>();
  // REQ-1359: llaves que ya se están reconstruyendo en segundo plano (una sola reconstrucción por llave a la vez).
  const refreshing = new Map<string, number>();
  const REFRESH_GUARD_MS = 60_000;
  const TIMEOUT = Symbol('timeout');

  /**
   * REQ-1359 / REQ-11076: arma la llave en segundo plano (waitUntil) y la deja en L1 y L2. Devuelve false si no arrancó:
   * la misma llave ya se está armando, o bien (REQ-11076, INC-032) OTRA llave se está armando en este isolate: solo corre
   * UNA reconstrucción a la vez, porque el índice del catálogo (~57 MB de pico desde D1) encimado con el árbol de
   * destinos pasaba de los 128 MB del isolate (`exceededMemory` en el primer `/tours` tras promover). La que no arrancó
   * la lanza la siguiente petición; mientras, se sigue sirviendo la copia que hay.
   */
  function scheduleRefresh<T>(key: string, policy: CachePolicy, load: () => Promise<T>, background: NonNullable<StaleOptions['background']>): boolean {
    const t = now();
    const started = refreshing.get(key);
    if (started && t - started <= REFRESH_GUARD_MS) return false;
    for (const [k, at] of refreshing) if (k !== key && t - at <= REFRESH_GUARD_MS) { log('refresh-deferred', key); return false; }
    refreshing.set(key, t);
    background((async () => {
      try {
        // REQ-10987: si otro isolate ya rearma esta llave, no se toca la base; se sigue sirviendo la copia.
        if (!(await leaseFree(key))) { log('lease-held', key); return; }
        // REQ-11454: el candado dura 60 s y la copia local 5 min: sin esta lectura, cada centro de datos con la copia
        // vieja volvía a armar de D1 lo que otro acababa de guardar (árbol de destinos: 30 armados al día en vez de 8).
        const newer = await deps.l2.getGlobal?.(key).catch((e) => { log("l2.getGlobal", e); return null; });
        if (newer && now() - newer.at < policy.ttlSec * 1000) {
          l1set(key, { at: newer.at, value: JSON.parse(newer.body) as T });
          log('refresh-from-global', key);
          return;
        }
        const value = await load();
        const at = now();
        l1set(key, { at, value });
        await deps.l2.put(key, { at, body: JSON.stringify(value) }, policy.ttlSec + policy.staleSec);
      } catch (e) { log("background-refresh", e); } finally { refreshing.delete(key); }
    })());
    return true;
  }

  /** REQ-10987: pide el candado global; sin `lease` o si falla, se puede cargar. */
  async function leaseFree(key: string): Promise<boolean> {
    if (!deps.l2.lease) return true;
    try { return await deps.l2.lease(key, LEASE_SEC); } catch (e) { log("lease", e); return true; }
  }

  /**
   * REQ-10987: sin copia y con el candado en manos de otro isolate, espera (cada `waitMs`, hasta `maxWaitMs`) a que la
   * nueva aparezca en L2 dentro de `maxStale`. Devuelve null si no llegó: entonces carga este isolate.
   */
  async function awaitOtherLoad(key: string, maxStale: number): Promise<unknown | null> {
    const start = now();
    while (now() - start < maxWaitMs) {
      await delay(waitMs);
      const value = await parsedFromL2(key, maxStale);
      if (value !== null) return value;
    }
    log('lease-abandoned', key);
    return null;
  }

  async function l2get(key: string) {
    try { return await deps.l2.get(key); } catch (e) { log("l2.get", e); return null; }
  }

  // REQ-10989 (INC-030): búsquedas de copia vencida en curso, una por llave, para que N visitantes que vencen el tope
  // en un isolate recién nacido no lean ni parseen N veces el mismo árbol de L2 (N copias en memoria → «exceeded memory»).
  const staleJobs = new Map<string, Promise<unknown | null>>();

  /** Lee una llave de L2 y, si sirve dentro de `maxStale`, la parsea UNA vez y la deja en L1 (misma copia para todos). */
  async function parsedFromL2(key: string, maxStale: number): Promise<unknown | null> {
    const mem = l1hit(key);
    if (mem && now() - mem.at < maxStale) return mem.value;
    const shared = await l2get(key);
    if (!shared || now() - shared.at >= maxStale) return null;
    try {
      const again = l1hit(key); // REQ-10989: otra petición pudo guardarla mientras se leía L2
      if (again && now() - again.at < maxStale) return again.value;
      const value = JSON.parse(shared.body) as unknown;
      l1set(key, { at: shared.at, value });
      return value;
    } catch (e) { log("l2.parse", e); return null; }
  }

  /** REQ-1359: la copia más reciente de una versión anterior que aún sirva (dentro de `staleSec` y con la forma aceptada). */
  async function previous(opts: StaleOptions, maxStale: number): Promise<unknown | null> {
    for (const k of opts.previousKeys ?? []) {
      const value = await parsedFromL2(k, maxStale).catch(() => null);
      if (value !== null && (!opts.accept || opts.accept(value))) return value;
    }
    return null;
  }

  /** REQ-10987: la copia vencida más reciente que aún sirva (L1 de la llave, L2 de la llave o versión anterior), dentro de `maxStale`. */
  async function staleCopy(key: string, hit: { at: number; value: unknown } | undefined, maxStale: number, opts: StaleOptions): Promise<unknown | null> {
    if (hit && now() - hit.at < maxStale) return hit.value;
    // REQ-10989: una sola búsqueda por llave a la vez; las demás peticiones esperan esa (con tope, REQ-036) y comparten el objeto.
    const running = staleJobs.get(key);
    if (running) {
      const r = await Promise.race([running.catch(() => null), delay(waitMs).then(() => TIMEOUT)]);
      if (r !== TIMEOUT) return r as unknown | null;
    }
    const job = (async () => (await parsedFromL2(key, maxStale)) ?? previous(opts, maxStale))();
    staleJobs.set(key, job);
    try { return await job; } finally { if (staleJobs.get(key) === job) staleJobs.delete(key); }
  }

  return {
    async get<T>(key: string, policy: CachePolicy, load: () => Promise<T>, opts: StaleOptions = {}): Promise<T> {
      const ttl = policy.ttlSec * 1000;
      const maxStale = ttl + policy.staleSec * 1000;
      const hit = l1hit(key);
      if (hit && now() - hit.at < ttl) return hit.value as T;

      const running = inflight.get(key);
      if (running) {
        const settled = running.job.then((v) => v, () => TIMEOUT);
        const r = await Promise.race([settled, delay(waitMs).then(() => TIMEOUT)]);
        if (r !== TIMEOUT) return r as T;
        log('inflight-timeout', key);
        // REQ-10987 (INC-030): tras el tope corto, antes que lanzar otra carga, se sirve una copia vencida
        // (L1, L2 o versión anterior) mientras la consulta en curso termina (stale-while-revalidate).
        const stale = await staleCopy(key, hit, maxStale, opts);
        if (stale) { log('inflight-stale-served', key); return stale as T; }
        // Sin copia: se sigue esperando la misma consulta hasta el tope largo (desde que empezó).
        const left = maxWaitMs - (now() - running.at);
        if (left > 0) {
          const r2 = await Promise.race([settled, delay(left).then(() => TIMEOUT)]);
          if (r2 !== TIMEOUT) return r2 as T;
        }
        log('inflight-abandoned', key);
      }

      const job = (async () => {
        const shared = await l2get(key);
        if (shared && now() - shared.at < ttl) {
          const value = JSON.parse(shared.body) as T;
          l1set(key, { at: shared.at, value });
          return value;
        }
        // REQ-11076 (INC-032): copia vencida de la misma llave dentro de staleSec (L1 primero: el mismo objeto, sin volver
        // a parsear; si no, L2 parseada una sola vez): se sirve ya y la nueva se arma en segundo plano.
        if (opts.swr && opts.background) {
          let stale: unknown = hit && now() - hit.at < maxStale ? hit.value : null;
          if (stale == null && shared && now() - shared.at < maxStale) {
            const again = l1hit(key); // otra petición pudo guardarla mientras se leía L2
            if (again && now() - again.at < maxStale) stale = again.value;
            else { try { stale = JSON.parse(shared.body) as unknown; l1set(key, { at: shared.at, value: stale }); } catch (e) { log("l2.parse", e); stale = null; } }
          }
          if (stale != null) {
            scheduleRefresh(key, policy, load, opts.background);
            log("swr-served", key);
            return stale as T;
          }
        }
        // REQ-1359: llave nueva sin copia (cambio de versión): se sirve la de la versión anterior y la nueva se arma aparte.
        if (opts.background && opts.previousKeys?.length && !shared && !hit) {
          const prev = await previous(opts, maxStale);
          if (prev) {
            scheduleRefresh(key, policy, load, opts.background);
            log("previous-served", key);
            return prev as T;
          }
        }
        // REQ-10987: sin copia que servir y con otro isolate rearmando la llave, se espera su resultado en vez de cargar.
        if (!hit && !shared && !(await leaseFree(key))) {
          const other = await awaitOtherLoad(key, maxStale);
          if (other !== null) { log('lease-waited', key); return other as T; }
        }
        try {
          const value = await load();
          const at = now();
          l1set(key, { at, value });
          try { await deps.l2.put(key, { at, body: JSON.stringify(value) }, policy.ttlSec + policy.staleSec); } catch (e) { log("l2.put", e); }
          return value;
        } catch (err) {
          const stale = [hit && { at: hit.at, value: hit.value }, shared && { at: shared.at, value: JSON.parse(shared.body) }]
            .filter((x): x is { at: number; value: unknown } => !!x && now() - x.at < maxStale)
            .sort((a, b) => b.at - a.at)[0];
          if (stale) { log("stale-served", err); return stale.value as T; }
          throw err;
        }
      })();
      const entry = { at: now(), job };
      inflight.set(key, entry);
      try { return (await job) as T; } finally { if (inflight.get(key) === entry) inflight.delete(key); }
    },
  };
}
