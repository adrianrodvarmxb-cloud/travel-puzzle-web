// npx vitest run src/cache/kv-binding.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest';

const env: Record<string, unknown> = {};
vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext: () => ({ env }) }));
import { cacheKvText, lazyCacheKv } from './kv-binding';

function ns(inicial: Record<string, string> = {}) {
  const data = new Map(Object.entries(inicial));
  return { data, get: vi.fn(async (k: string) => data.get(k) ?? null), put: vi.fn(async (k: string, v: string) => { data.set(k, v); }) };
}

describe('REQ-11454: el humo del PR lee la copia de producción en vez de rearmar el catálogo desde D1', () => {
  beforeEach(() => { for (const k of Object.keys(env)) delete env[k]; });

  it('REQ-11454: sin copia local lee la de producción; lo que guarda queda solo en el runner', async () => {
    const local = ns(), prod = ns({ catalog: 'prod' });
    Object.assign(env, { CACHE_KV: local, CACHE_KV_LECTURA: prod });
    const kv = lazyCacheKv();
    expect(await kv.get('catalog')).toBe('prod');
    await kv.put('catalog', 'nuevo', { expirationTtl: 60 });
    expect(await kv.get('catalog')).toBe('nuevo');
    expect(prod.put).not.toHaveBeenCalled();
    expect(prod.data.get('catalog')).toBe('prod');
  });

  it('REQ-11454: en producción (sin CACHE_KV_LECTURA) una llave sin copia sigue dando null', async () => {
    env.CACHE_KV = ns();
    expect(await lazyCacheKv().get('catalog')).toBeNull();
  });

  it('REQ-11454: tokens y candados de acceso no pasan por la copia de lectura', async () => {
    const prod = ns({ token: 'secreto' });
    Object.assign(env, { CACHE_KV: ns(), CACHE_KV_LECTURA: prod });
    expect(await cacheKvText()!.get('token')).toBeNull();
    expect(prod.get).not.toHaveBeenCalled();
  });
});
