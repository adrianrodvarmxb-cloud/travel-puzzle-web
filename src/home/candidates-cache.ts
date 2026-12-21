/**
 * REQ-11412: caché compartida de las candidatas del inicio (medidor de reseñas + candidatas por proveedor). Raíz del
 * dominio (I/O): la llave NO lleva idioma, así el inicio en sus 6 idiomas y /api/home/carrusel leen D1 una sola vez por
 * vencimiento. 3 h (`POLICY.homeCatalogo`; reporte de D1 del 17-12); va a KV (`KV_FAMILIES`) para que los centros de datos la compartan.
 */
import { cached, cacheKey, POLICY } from "@/cache/edge";
import type { CandidatesMemo, GeoMemo, StatsMemo } from "./load";

/**
 * REQ-11454 (reporte de D1 del 20-12-2026, run 50585884965: candidatas 77,254 filas × 56 al día): vencida, se sirve la copia
 * y se rearma en segundo plano con el candado global (LEASE_FAMILIES); sin esto cada centro de datos rearmaba de D1.
 */
const SWR = { swr: true } as const;

// REQ-11412
export const homeCandidatesMemo: CandidatesMemo = (parts, load) =>
  cached(cacheKey("homeTourCandidates", { ...parts, v: 1 }), POLICY.homeCatalogo, load, SWR);

/** REQ-11412: cifras y continentes del inicio, sin idioma ni bandera de pago (no dependen de ellos). */
export const homeStatsMemo: StatsMemo = (load) =>
  cached(cacheKey("homeStats", { v: 1 }), POLICY.homeCatalogo, load, SWR);

/**
 * REQ-11412: carrusel principal (ciudades del hero con su conteo, ~19,900 filas por lectura) y destinos del inicio (groupBy por
 * ciudad + fotos). No dependen del idioma: antes se leían una vez por idioma y centro de datos (reporte de D1 del 17-12).
 */
export const homeGeoMemo: GeoMemo = (part, load) =>
  cached(cacheKey("homeGeo", { part, v: 1 }), POLICY.homeCatalogo, load, SWR);
