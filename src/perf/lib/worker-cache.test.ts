import { describe, it, expect } from 'vitest';
import { workerCacheKey, isStorable, toStored, toClient, parseCookies, storedState, FRESH_SEC, STALE_SEC } from './worker-cache';
import { EDGE_CACHE_HEADER, EDGE_CACHE_VALUE } from './edge-cache';

const req = (url: string, h: Record<string, string> = {}, method = 'GET') => new Request(url, { method, headers: h });
const ok = (extra: Record<string, string> = {}) => new Response('<html>hola</html>', { status: 200, headers: { [EDGE_CACHE_HEADER]: EDGE_CACHE_VALUE, 'cache-control': 'private, no-cache, no-store, max-age=0, must-revalidate', ...extra } });

describe('REQ-3498: qué peticiones usan la caché del Worker', () => {
  it('REQ-3498: GET pública sin sesión → llave con la URL y el idioma de la cookie', () => {
    expect(workerCacheKey(req('https://travelpuzzle.com.mx/tours?ciudad=roma'))).toBe('https://travelpuzzle.com.mx/tours?ciudad=roma#tp-lang=');
    expect(workerCacheKey(req('https://travelpuzzle.com.mx/tours', { cookie: 'preferredLanguage=en; otra=1' }))).toBe('https://travelpuzzle.com.mx/tours#tp-lang=en');
  });
  it('REQ-3498: sin llave si hay sesión, ruta privada, POST/HEAD o navegación interna de Next', () => {
    expect(workerCacheKey(req('https://travelpuzzle.com.mx/tours', { cookie: '__Secure-authjs.session-token=x' }))).toBeNull();
    expect(workerCacheKey(req('https://travelpuzzle.com.mx/admin/viajes'))).toBeNull();
    expect(workerCacheKey(req('https://travelpuzzle.com.mx/api/map/cities'))).toBeNull();
    expect(workerCacheKey(req('https://travelpuzzle.com.mx/tours', {}, 'POST'))).toBeNull();
    expect(workerCacheKey(req('https://travelpuzzle.com.mx/tours', {}, 'HEAD'))).toBeNull();
    for (const h of ['rsc', 'next-router-prefetch', 'next-router-state-tree', 'next-action']) expect(workerCacheKey(req('https://travelpuzzle.com.mx/tours', { [h]: '1' })), h).toBeNull();
  });
  it('REQ-12234: un encabezado interno puesto por el visitante no escribe en la caché', () => {
    for (const h of ['x-middleware-prefetch', 'x-middleware-subrequest', 'x-nextjs-data', 'x-matched-path', 'x-now-route-matches', 'next-resume', 'x-next-resume-state-length']) expect(workerCacheKey(req('https://travelpuzzle.com.mx/tours', { [h]: '1' })), h).toBeNull();
  });
  it('REQ-3498: estáticos y recursos con hash no pasan por esta caché', () => {
    expect(workerCacheKey(req('https://travelpuzzle.com.mx/_next/static/chunks/a.js'))).toBeNull();
    expect(workerCacheKey(req('https://travelpuzzle.com.mx/cdn-cgi/image/width=640/x.jpg'))).toBeNull();
  });
  it('REQ-3498: parseCookies lee nombres y valores', () => {
    expect(parseCookies('a=1; preferredLanguage=en;b=x=y')).toEqual({ a: '1', preferredLanguage: 'en', b: 'x=y' });
    expect(parseCookies(null)).toEqual({});
  });
});

describe('REQ-3498: qué respuestas se guardan y cómo salen', () => {
  it('REQ-3498: solo 200 con la marca del borde y sin Set-Cookie', () => {
    expect(isStorable(ok())).toBe(true);
    expect(isStorable(new Response('x', { status: 200 }))).toBe(false);
    expect(isStorable(new Response('x', { status: 500, headers: { [EDGE_CACHE_HEADER]: EDGE_CACHE_VALUE } }))).toBe(false);
    expect(isStorable(ok({ 'set-cookie': 'a=1' }))).toBe(false);
  });
  it('REQ-3498 / REQ-10956: la copia guardada vive 5 min fresca + 1 día de respaldo en la Cache API, con su hora, y sin la marca del borde', () => {
    const s = toStored(ok(), 1_700_000_000_000);
    expect(FRESH_SEC).toBe(300);
    expect(STALE_SEC).toBe(86400);
    expect(s.headers.get('cache-control')).toBe('public, max-age=86700');
    expect(s.headers.get('x-tp-stored-at')).toBe('1700000000000');
    expect(s.headers.get(EDGE_CACHE_HEADER)).toBeNull();
  });
  it('REQ-10956 (INC-030, gate B): la copia es fresca 5 min; después es respaldo hasta 1 día; sin hora (copias viejas) cuenta como fresca', () => {
    const at = 1_700_000_000_000;
    const s = toStored(ok(), at);
    expect(storedState(s, at + 299_000)).toBe('fresh');
    expect(storedState(s, at + 301_000)).toBe('stale');
    expect(storedState(s, at + 86_700_000 + 1)).toBe('expired');
    expect(storedState(new Response('x', { headers: { 'cache-control': 'public, max-age=300' } }), at)).toBe('fresh');
  });
  it('REQ-3498: al navegador siempre le sale private/no-store, con x-tp-cache', async () => {
    const c = toClient(toStored(ok()), 'HIT');
    expect(c.headers.get('cache-control')).toBe('private, no-cache, no-store, max-age=0, must-revalidate');
    expect(c.headers.get('x-tp-cache')).toBe('HIT');
    expect(c.headers.get('x-tp-stored-at')).toBeNull();
    expect(await c.text()).toBe('<html>hola</html>');
  });
  it('REQ-10956: la copia de respaldo sale como STALE', () => {
    expect(toClient(toStored(ok()), 'STALE').headers.get('x-tp-cache')).toBe('STALE');
  });
});

// REQ-10971 (INC-031): la copia de respaldo no debe cruzar versiones del Worker (sus chunks ya no existen tras publicar).
describe('REQ-10971: la llave lleva la versión del Worker', () => {
  it('REQ-10971: con versión, la llave la lleva en la query (parte segura de la Cache API) y conserva el idioma', () => {
    expect(workerCacheKey(req('https://travelpuzzle.com.mx/tours?ciudad=roma'), 'v-abc')).toBe('https://travelpuzzle.com.mx/tours?ciudad=roma&__tpv=v-abc#tp-lang=');
    expect(workerCacheKey(req('https://travelpuzzle.com.mx/tours', { cookie: 'preferredLanguage=en' }), 'v-abc')).toBe('https://travelpuzzle.com.mx/tours?__tpv=v-abc#tp-lang=en');
  });
  it('REQ-10971: dos versiones distintas nunca comparten llave; sin versión (local), la llave de siempre', () => {
    const r = () => req('https://travelpuzzle.com.mx/destinos/gb/londres');
    expect(workerCacheKey(r(), 'v1')).not.toBe(workerCacheKey(r(), 'v2'));
    expect(workerCacheKey(r())).toBe('https://travelpuzzle.com.mx/destinos/gb/londres#tp-lang=');
    expect(workerCacheKey(r(), '')).toBe(workerCacheKey(r()));
  });
  it('REQ-10971: el sitio no ve el parámetro de versión (la llave no es la petición) y la versión no abre rutas privadas', () => {
    expect(workerCacheKey(req('https://travelpuzzle.com.mx/admin/viajes'), 'v1')).toBeNull();
    expect(workerCacheKey(req('https://travelpuzzle.com.mx/tours?__tpv=falsa'), 'v1')).toBe('https://travelpuzzle.com.mx/tours?__tpv=v1#tp-lang=');
  });
});
