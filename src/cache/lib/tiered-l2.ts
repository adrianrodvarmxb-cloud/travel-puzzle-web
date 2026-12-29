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
// REQ-11412: `homeGeo`, carrusel principal y destinos del inicio (sin idioma).
// REQ-11412: `homeTourCandidates`, las candidatas sin idioma del inicio y sus carruseles; `homeStats`, cifras y continentes.
// REQ-11412 (reporte de D1 del 16-12-2026): `tours-metadata` (COUNT de activos, 4.5 M filas/día) y `countries` (GROUP BY por
// país, 3 M/día): sin idioma y con resultado chico; en KV los rearma un centro de datos en vez de cada uno.
// REQ-11454 (reporte de D1 del 21-12-2026, run 50933474167): `fichaOtros` («Otras experiencias», por ciudad y sin idioma): ~23 mil
// lecturas al día (~1.2 M filas) porque cada centro de datos armaba su copia.
// REQ-11776: `agenteTours`, el índice de la búsqueda de Mila (~6 MB).
// REQ-11454 (reporte por minuto del 22-12-2026, run 51217353741): listas cortas que duran de 1 a 24 h pero leen cientos o miles
// de filas. Con la copia solo en cada centro de datos se rearmaban en todos, y los crons corren en uno distinto cada vez, así
// que casi nunca la encontraban. El gate A de REQ-11002 sigue: las páginas HTML y las llaves por visita no van a KV.
export const KV_FAMILIES = ["catalog", "destinos", "home", "homeCarouselOrder", "homeCarouselPage", "catalogTotal", "homeTourCandidates", "homeStats", "homeGeo", "tours-metadata", "countries", "tripCardSources", "fichaOtros", "agenteTours",
  "providerCities", "ciudadesDeViaje", "viajes-sitemap", "countryCodes",
  "traduccionesPendientes", "tablaPractica", "viajesPublicados", "descripcionesPendientes", "descripcionesLargasPendientes", "tablaDescripciones", "reviewsStale"] as const;
/**
 * REQ-10987 (18-12-2026, «D1 DB is overloaded» del deploy 50145104415): familias con candado global de recarga. Solo un
 * isolate en el mundo rearma de D1 a la vez el índice del catálogo o el árbol de destinos.
 */
// REQ-11454 (reporte de D1 del 20-12-2026, run 50585884965): también las memorias sin idioma del inicio (candidatas: 77 mil filas).
// REQ-11454 (run 50587607436): `tripCardSources`, los viajes publicados sin idioma (4.6 MB; 2,114 rearmados al día por centro de datos).
export const LEASE_FAMILIES = ["catalog", "destinos", "homeTourCandidates", "homeStats", "homeGeo", "tripCardSources", "countries", "agenteTours"] as const;
const LEASE_PREFIX = "lease:";
/** KV exige un TTL de al menos 60 s. */
const KV_MIN_TTL = 60;
/** Copia local que se llena desde KV (la frescura la decide `at`, no este TTL). */
const LOCAL_FILL_SEC = 300;
/** KV acepta llaves de hasta 512 bytes. */
const MAX_KEY = 480;

const familyOf = (key: string) => { const i = key.indexOf("?"); return i < 0 ? key : key.slice(0, i); };

/**
 * REQ-11298 (INC-034, 11-12-2026): formato de KV sin doble JSON. Antes se guardaba `JSON.stringify({ at, body })` con el
 * índice del catálogo (~12 MB de JSON) dentro de `body`: al leer, el isolate tenía a la vez el texto de KV con todas las
 * comillas escapadas, el `body` desescapado (otra copia) y luego el índice parseado, y moría con «exceeded resource
 * limits» (1102) en `/tours?search=…` de un isolate frío. Ahora: `<at>\n<body>`; leer es cortar la primera línea
 * (V8 no copia la cadena) y no hay escapes. Lo guardado con el formato viejo se sigue leyendo hasta que venza.
 */
export const KV_FORMAT_PREFIX = "tp1:";
export function encodeKv(value: { at: number; body: string }): string {
  return `${KV_FORMAT_PREFIX}${value.at}\n${value.body}`;
}
export function decodeKv(raw: string): { at: number; body: string } | null {
  if (raw.startsWith(KV_FORMAT_PREFIX)) {
    const nl = raw.indexOf("\n");
    if (nl < 0) return null;
    const at = Number(raw.slice(KV_FORMAT_PREFIX.length, nl));
    return Number.isFinite(at) ? { at, body: raw.slice(nl + 1) } : null;
  }
  const old = JSON.parse(raw) as { at?: unknown; body?: unknown }; // formato anterior (REQ-11002)
  return typeof old?.at === "number" && typeof old?.body === "string" ? { at: old.at, body: old.body } : null;
}

// REQ-11002
export function createTieredL2(d: { local: L2Store; global: KvLike | null; families?: readonly string[]; onError?: (where: string, err: unknown) => void }): L2Store {
  const families = new Set<string>(d.families ?? KV_FAMILIES);
  const onError = d.onError ?? (() => {});
  const usesKv = (key: string) => !!d.global && families.has(familyOf(key)) && new TextEncoder().encode(key).length <= MAX_KEY;
  const leaseFamilies = new Set<string>(LEASE_FAMILIES);
  /** Lee KV y deja la copia local al día. */
  async function fromGlobal(key: string) {
    const raw = await d.global!.get(key);
    const value = raw ? decodeKv(raw) : null; // REQ-11298
    if (value) await d.local.put(key, value, LOCAL_FILL_SEC);
    return value;
  }
  return {
    // REQ-11454
    getGlobal: async (key) => (usesKv(key) ? fromGlobal(key) : null),
    // REQ-10987: candado en KV; falla abierto (sin KV, familia ligera o KV caída, se puede cargar).
    async lease(key, ttlSec) {
      if (!usesKv(key) || !leaseFamilies.has(familyOf(key))) return true;
      const leaseKey = LEASE_PREFIX + key;
      try {
        if (await d.global!.get(leaseKey)) return false;
        await d.global!.put(leaseKey, String(Date.now()), { expirationTtl: Math.max(KV_MIN_TTL, Math.round(ttlSec)) });
        return true;
      } catch (err) {
        onError("kv-lease", err);
        return true;
      }
    },
    async get(key) {
      const hit = await d.local.get(key);
      if (hit || !usesKv(key)) return hit;
      try {
        return await fromGlobal(key);
      } catch (err) {
        onError("kv-get", err);
        return null;
      }
    },
    // REQ-11454 (reporte de D1 del 19-12-2026, run 50515742014): con la copia local por `maxAgeSec` (27 h en el catálogo),
    // el centro de datos que rearmaba no volvía a leer KV y cada uno rearmaba solo al vencer (catálogo 1,591 páginas/día,
    // candidatas del inicio 71 armados en vez de 8). Con KV al día, la local dura lo mismo que al llenarse desde KV.
    async put(key, value, maxAgeSec) {
      if (!usesKv(key)) return d.local.put(key, value, maxAgeSec);
      let kvOk = true;
      try {
        await d.global!.put(key, encodeKv(value), { expirationTtl: Math.max(KV_MIN_TTL, Math.round(maxAgeSec)) });
      } catch (err) {
        kvOk = false;
        onError("kv-put", err);
      }
      await d.local.put(key, value, kvOk ? Math.min(maxAgeSec, LOCAL_FILL_SEC) : maxAgeSec);
    },
  };
}
