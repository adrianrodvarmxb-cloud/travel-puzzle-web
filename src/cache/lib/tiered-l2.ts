/**
 * REQ-11002 (auditoría 4-12-2026, H02; gates A1/B1 firmados el 5-12-2026): L2 en dos niveles.
 * 1) Cache API local (por centro de datos, rápida, sin costo).
 * 2) KV global (todos los centros de datos), solo para las familias pesadas (gate A: «solo datos pesados»).
 * Un centro de datos sin copia local toma la de KV en lugar de reconstruir desde D1. Puro: los almacenes se inyectan.
 * Sin KV (`global: null`) se comporta exactamente como antes.
 */
import type { L2Store } from "./shared-cache";

export interface KvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts: { expirationTtl: number }): Promise<void>;
}

/** Familias (prefijo antes de «?») que van a KV: índice del catálogo, árbol de destinos y home. */
// REQ-11249: `catalogTotal` (el número del inicio) también, para que un centro de datos nuevo no rearme el índice por él.
export const KV_FAMILIES = ["catalog", "destinos", "home", "homeCarouselOrder", "homeCarouselPage", "catalogTotal"] as const;
/** KV exige un TTL de al menos 60 s. */
const KV_MIN_TTL = 60;
/** Copia local que se llena desde KV (la frescura la decide `at`, no este TTL). */
const LOCAL_FILL_SEC = 300;
/** KV acepta llaves de hasta 512 bytes. */
const MAX_KEY = 480;

const familyOf = (key: string) => { const i = key.indexOf("?"); return i < 0 ? key : key.slice(0, i); };

// REQ-11002
export function createTieredL2(d: { local: L2Store; global: KvLike | null; families?: readonly string[]; onError?: (where: string, err: unknown) => void }): L2Store {
  const families = new Set<string>(d.families ?? KV_FAMILIES);
  const onError = d.onError ?? (() => {});
  const usesKv = (key: string) => !!d.global && families.has(familyOf(key)) && new TextEncoder().encode(key).length <= MAX_KEY;
  return {
    async get(key) {
      const hit = await d.local.get(key);
      if (hit || !usesKv(key)) return hit;
      try {
        const raw = await d.global!.get(key);
        if (!raw) return null;
        const value = JSON.parse(raw) as { at: number; body: string };
        await d.local.put(key, value, LOCAL_FILL_SEC);
        return value;
      } catch (err) {
        onError("kv-get", err);
        return null;
      }
    },
    async put(key, value, maxAgeSec) {
      await d.local.put(key, value, maxAgeSec);
      if (!usesKv(key)) return;
      try {
        await d.global!.put(key, JSON.stringify(value), { expirationTtl: Math.max(KV_MIN_TTL, Math.round(maxAgeSec)) });
      } catch (err) {
        onError("kv-put", err);
      }
    },
  };
}
