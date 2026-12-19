import { describe, it, expect, vi } from 'vitest';
import { serveWithCache } from './worker-cache';
import { EDGE_CACHE_HEADER, EDGE_CACHE_VALUE } from './lib/edge-cache';

import { expandirWrangler } from "@/site/lib/banderas";
function fakeCache() {
  const m = new Map<string, Response>();
  return {
    m,
    match: async (k: string) => m.get(k)?.clone(),
    put: async (k: string, r: Response) => { m.set(k, r); },
  };
}
const ctx = () => { const p: Promise<unknown>[] = []; return { waitUntil: (x: Promise<unknown>) => p.push(x), done: () => Promise.all(p) }; };
const page = (status = 200) => new Response(`v${Math.random()}`, { status, headers: status === 200 ? { [EDGE_CACHE_HEADER]: EDGE_CACHE_VALUE } : {} });

describe('REQ-3498: serveWithCache (caché del Worker con dependencias inyectadas)', () => {
  it('REQ-3498: primera visita MISS y se guarda; la segunda es HIT sin llamar al sitio', async () => {
    const cache = fakeCache(); const origin = vi.fn(async () => page()); const c = ctx();
    const r1 = await serveWithCache(new Request('https://travelpuzzle.com.mx/tours'), origin, cache, c);
    await c.done();
    expect(r1.headers.get('x-tp-cache')).toBe('MISS');
    const body1 = await r1.text();
    const r2 = await serveWithCache(new Request('https://travelpuzzle.com.mx/tours'), origin, cache, ctx());
    expect(r2.headers.get('x-tp-cache')).toBe('HIT');
    expect(await r2.text()).toBe(body1);
    expect(origin).toHaveBeenCalledTimes(1);
  });
  it('REQ-3498: con sesión no lee ni escribe la caché', async () => {
    const cache = fakeCache(); const origin = vi.fn(async () => page()); const c = ctx();
    const r = await serveWithCache(new Request('https://travelpuzzle.com.mx/tours', { headers: { cookie: 'authjs.session-token=x' } }), origin, cache, c);
    await c.done();
    expect(r.headers.get('x-tp-cache')).toBeNull();
    expect(cache.m.size).toBe(0);
  });
  it('REQ-3498: un error 5xx nunca se guarda', async () => {
    const cache = fakeCache(); const c = ctx();
    const r = await serveWithCache(new Request('https://travelpuzzle.com.mx/tours'), async () => page(500), cache, c);
    await c.done();
    expect(r.status).toBe(500);
    expect(cache.m.size).toBe(0);
  });
  it('REQ-3498: si la Cache API falla, la página sale igual del sitio', async () => {
    const broken = { match: async () => { throw new Error('caída'); }, put: async () => { throw new Error('caída'); } };
    const r = await serveWithCache(new Request('https://travelpuzzle.com.mx/tours'), async () => page(), broken, ctx());
    expect(r.status).toBe(200);
  });
  it('REQ-3498: cada idioma tiene su copia', async () => {
    const cache = fakeCache(); const c = ctx();
    await serveWithCache(new Request('https://travelpuzzle.com.mx/ayuda', { headers: { cookie: 'preferredLanguage=en' } }), async () => page(), cache, c);
    await c.done();
    const r = await serveWithCache(new Request('https://travelpuzzle.com.mx/ayuda', { headers: { cookie: 'preferredLanguage=es' } }), async () => page(), cache, ctx());
    expect(r.headers.get('x-tp-cache')).toBe('MISS');
  });
});

describe('REQ-10956 (INC-030, gate B): copia de respaldo mientras se renueva en segundo plano', () => {
  const at = 1_700_000_000_000;
  it('REQ-10956: pasados los 5 min, la copia sale al instante como STALE y el sitio se vuelve a pedir en segundo plano', async () => {
    const cache = fakeCache(); const origin = vi.fn(async () => page()); const c1 = ctx();
    const r1 = await serveWithCache(new Request('https://travelpuzzle.com.mx/en'), origin, cache, c1, { now: () => at });
    await c1.done();
    const body1 = await r1.text();
    const c2 = ctx();
    const r2 = await serveWithCache(new Request('https://travelpuzzle.com.mx/en'), origin, cache, c2, { now: () => at + 600_000 });
    expect(r2.headers.get('x-tp-cache')).toBe('STALE');
    expect(await r2.text()).toBe(body1);
    expect(r2.headers.get('cache-control')).toBe('private, no-cache, no-store, max-age=0, must-revalidate');
    await c2.done();
    expect(origin).toHaveBeenCalledTimes(2);
    const r3 = await serveWithCache(new Request('https://travelpuzzle.com.mx/en'), origin, cache, ctx(), { now: () => at + 601_000 });
    expect(r3.headers.get('x-tp-cache')).toBe('HIT');
    expect(await r3.text()).not.toBe(body1);
  });
  it('REQ-10956: si la renovación en segundo plano falla (5xx o error), la copia de respaldo se queda y nadie recibe el error', async () => {
    const cache = fakeCache(); const c1 = ctx();
    const r1 = await serveWithCache(new Request('https://travelpuzzle.com.mx/en'), async () => page(), cache, c1, { now: () => at });
    await c1.done();
    const body1 = await r1.text();
    const c2 = ctx();
    const r2 = await serveWithCache(new Request('https://travelpuzzle.com.mx/en'), async () => page(500), cache, c2, { now: () => at + 600_000 });
    expect(r2.status).toBe(200);
    await c2.done();
    const c3 = ctx();
    const r3 = await serveWithCache(new Request('https://travelpuzzle.com.mx/en'), async () => { throw new Error('caída'); }, cache, c3, { now: () => at + 700_000 });
    expect(r3.status).toBe(200);
    expect(await r3.text()).toBe(body1);
    await expect(c3.done()).resolves.toBeDefined();
  });
  it('REQ-10956: varias visitas STALE seguidas renuevan una sola vez por isolate (guardia de 60 s)', async () => {
    const cache = fakeCache(); const c1 = ctx();
    await serveWithCache(new Request('https://travelpuzzle.com.mx/en-guardia'), async () => page(), cache, c1, { now: () => at });
    await c1.done();
    let pending: (() => void) | null = null;
    const slow = vi.fn(() => new Promise<Response>((resolve) => { pending = () => resolve(page()); }));
    const c2 = ctx();
    await serveWithCache(new Request('https://travelpuzzle.com.mx/en-guardia'), slow, cache, c2, { now: () => at + 600_000 });
    await serveWithCache(new Request('https://travelpuzzle.com.mx/en-guardia'), slow, cache, ctx(), { now: () => at + 601_000 });
    expect(slow).toHaveBeenCalledTimes(1);
    pending!();
    await c2.done();
  });
  it('REQ-10956: una copia más vieja que 1 día ya no sirve de respaldo: se vuelve a pedir al sitio y sale MISS', async () => {
    const cache = fakeCache(); const c1 = ctx();
    await serveWithCache(new Request('https://travelpuzzle.com.mx/en'), async () => page(), cache, c1, { now: () => at });
    await c1.done();
    const r = await serveWithCache(new Request('https://travelpuzzle.com.mx/en'), async () => page(), cache, ctx(), { now: () => at + 86_700_000 + 1 });
    expect(r.headers.get('x-tp-cache')).toBe('MISS');
  });
});

describe('REQ-3498: worker.ts usa la caché', () => {
  it('REQ-3498: fetch del Worker pasa por serveWithCache con caches.default', async () => {
    const { readFileSync } = await import('node:fs');
    const w = readFileSync('worker.ts', 'utf8');
    expect(w).toContain("import { serveWithCache, type PageCache } from \"./src/perf/worker-cache\"");
    expect(w).toMatch(/serveWithCache\(request, \(\) => handler\.fetch\(request, env, ctx\), \(caches as unknown as \{ default: PageCache \}\)\.default, ctx, \{ build: env\.CF_VERSION_METADATA\?\.id \?\? "" \}\)/); // REQ-10971
  });
});

// REQ-10971 (INC-031): tras publicar otra versión, la copia STALE de la anterior no se sirve (apuntaba a chunks que ya no existen).
describe('REQ-10971: la caché no cruza versiones del Worker', () => {
  it('REQ-10971: la copia guardada por la versión anterior no sale como STALE en la nueva versión: se renderiza de nuevo (MISS) y se guarda aparte', async () => {
    const cache = fakeCache(); const origin = vi.fn(async () => page());
    let t = 1_000_000;
    const c1 = ctx();
    await serveWithCache(new Request('https://travelpuzzle.com.mx/tours'), origin, cache, c1, { now: () => t, build: 'v1' });
    await c1.done();
    t += 10 * 60_000; // ya pasó la frescura (5 min): en la misma versión saldría STALE
    const c2 = ctx();
    const r = await serveWithCache(new Request('https://travelpuzzle.com.mx/tours'), origin, cache, c2, { now: () => t, build: 'v2' });
    await c2.done();
    expect(r.headers.get('x-tp-cache')).toBe('MISS');
    expect(origin).toHaveBeenCalledTimes(2);
    expect([...cache.m.keys()].sort()).toEqual(['https://travelpuzzle.com.mx/tours?__tpv=v1#tp-lang=', 'https://travelpuzzle.com.mx/tours?__tpv=v2#tp-lang=']);
    const r2 = await serveWithCache(new Request('https://travelpuzzle.com.mx/tours'), origin, cache, ctx(), { now: () => t, build: 'v2' });
    expect(r2.headers.get('x-tp-cache')).toBe('HIT');
  });
});

describe('REQ-10971: la versión del Worker llega al Worker', () => {
  it('REQ-10971: wrangler.jsonc declara el binding version_metadata CF_VERSION_METADATA', async () => {
    const { readFileSync } = await import('node:fs');
    const w = expandirWrangler(readFileSync('wrangler.jsonc', 'utf8'));
    expect(w).toMatch(/"version_metadata":\s*\{\s*"binding":\s*"CF_VERSION_METADATA"\s*\}/);
  });
});
