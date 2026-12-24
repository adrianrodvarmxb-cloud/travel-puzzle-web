/**
 * REQ-11002 / REQ-11047: I/O del binding `CACHE_KV` (namespace `travel-puzzle-cache`, creado el 5-12-2026, gate B1).
 * Se resuelve en cada llamada: al cargar el módulo aún no hay contexto de Cloudflare. Sin binding (build, tests): null.
 */
import { getCloudflareContext } from '@opennextjs/cloudflare';
import type { KvLike } from './lib/tiered-l2';

interface KvNamespaceLike { get(key: string, type: 'text'): Promise<string | null>; put(key: string, value: string, opts?: { expirationTtl: number }): Promise<void> }

export function cacheKvBinding(nombre: 'CACHE_KV' | 'CACHE_KV_LECTURA' = 'CACHE_KV'): KvNamespaceLike | null {
  try {
    return (getCloudflareContext().env as unknown as Partial<Record<string, KvNamespaceLike>>)[nombre] ?? null;
  } catch {
    return null;
  }
}

/**
 * Adaptador perezoso para `createTieredL2`: sin binding, lee null y no escribe.
 * REQ-11454: CACHE_KV_LECTURA solo existe en el humo del PR (`configCi`): la caché de producción, que nunca se escribe.
 */
export function lazyCacheKv(): KvLike {
  return {
    async get(key) { return (await cacheKvBinding()?.get(key, 'text')) ?? (await cacheKvBinding('CACHE_KV_LECTURA')?.get(key, 'text')) ?? null; },
    async put(key, value, opts) { const kv = cacheKvBinding(); if (kv) await kv.put(key, value, opts); },
  };
}

/** Para `kvTokenStore`: misma interfaz de texto. */
export function cacheKvText(): { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl: number }): Promise<void> } | null {
  const kv = cacheKvBinding();
  return kv ? { get: (k) => kv.get(k, 'text'), put: (k, v, o) => kv.put(k, v, o) } : null;
}
