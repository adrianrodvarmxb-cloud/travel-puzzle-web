/**
 * REQ-11412: caché compartida de las candidatas del inicio (medidor de reseñas + candidatas por proveedor). Raíz del
 * dominio (I/O): la llave NO lleva idioma, así el inicio en sus 6 idiomas y /api/home/carrusel leen D1 una sola vez por
 * vencimiento. Misma política que el inicio (30 min); va a KV (`KV_FAMILIES`) para que los centros de datos la compartan.
 */
import { cached, cacheKey, POLICY } from "@/cache/edge";
import type { CandidatesMemo, StatsMemo } from "./load";

// REQ-11412
export const homeCandidatesMemo: CandidatesMemo = (parts, load) =>
  cached(cacheKey("homeTourCandidates", { ...parts, v: 1 }), POLICY.home, load);

/** REQ-11412: cifras y continentes del inicio, sin idioma ni bandera de pago (no dependen de ellos). */
export const homeStatsMemo: StatsMemo = (load) =>
  cached(cacheKey("homeStats", { v: 1 }), POLICY.home, load);
