/**
 * REQ-11002 / REQ-11047: I/O del binding `CACHE_KV` (namespace `travel-puzzle-cache`, creado el 5-12-2026, gate B1).
 * Se resuelve en cada llamada: al cargar el módulo aún no hay contexto de Cloudflare. Sin binding (build, tests): null.
 */
import { getCloudflareContext } from '@opennextjs/cloudflare';
import type { KvLike } from './lib/tiered-l2';

interface KvNamespaceLike { get(key: string, type: 'text'): Promise<string | null>; put(key: string, value: string, opts?: { expirationTtl: number }): Promise<void> }

export function cacheKvBinding(): KvNamespaceLike | null {
  try {
    return ((getCloudflareContext().env as unknown as { CACHE_KV?: KvNamespaceLike }).CACHE_KV) ?? null;
  } catch {
    return null;
  }
}

/** Adaptador perezoso para `createTieredL2`: sin binding, lee null y no escribe. */
export function lazyCacheKv(): KvLike {
  return {
    async get(key) { const kv = cacheKvBinding(); return kv ? kv.get(key, 'text') : null; },
    async put(key, value, opts) { const kv = cacheKvBinding(); if (kv) await kv.put(key, value, opts); },
  };
}

/** Para `kvTokenStore`: misma interfaz de texto. */
export function cacheKvText(): { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl: number }): Promise<void> } | null {
  const kv = cacheKvBinding();
  return kv ? { get: (k) => kv.get(k, 'text'), put: (k, v, o) => kv.put(k, v, o) } : null;
}
