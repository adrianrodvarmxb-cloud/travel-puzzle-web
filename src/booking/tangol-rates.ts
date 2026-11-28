/**
 * REQ-10959 · Tarifas públicas de Tangol en vivo para la página del paso de reserva (ola 8, PR 3). Capa de I/O del
 * dominio: recibe por parámetro cómo pedir las tarifas, la caché compartida y dónde registrar un fallo (DIP, como
 * `src/tours/availability.ts`); el cableado real vive en `tangolRatesDeps`. La lógica (qué días, qué opciones, qué
 * total) está en `lib/tangol-steps.ts`, que se prueba sin red.
 *
 * Reglas: una llamada por tour (`GetTourRates`) por la caché compartida (G10 = A: en vivo con caché corta, no de la
 * base; `availabilityRules` no guarda montos, REQ-1543); si Tangol falla, la página no se cae: devuelve null y la
 * ruta cae al asesor (regla 7 del blindaje). Nada de aquí reserva ni cobra.
 */
import type { TangolRates } from "@/tangol/lib/schemas";

export interface TangolRatesDeps {
  /** Tarifas del tour por la pasarela; null = no hay forma de pedirlas (bandera apagada o sin pasarela). */
  getRates: ((externalId: number) => Promise<TangolRates>) | null;
  cached: <T>(key: string, load: () => Promise<T>) => Promise<T>;
  log: (donde: string, err: unknown) => void;
}

/** Llave distinta de la del calendario de la ficha (`rates:…:v1`, forma resumida): aquí viajan las tarifas completas. */
// REQ-10959
export function tangolRatesCacheKey(externalId: number): string {
  return `rates:tangol:${externalId}:full:v1`;
}

// REQ-10959
export async function loadTangolRates(externalId: number, deps: TangolRatesDeps): Promise<TangolRates | null> {
  if (!deps.getRates) return null;
  const pedir = deps.getRates;
  try {
    return await deps.cached(tangolRatesCacheKey(externalId), () => pedir(externalId));
  } catch (e) {
    deps.log(`[reserva] tarifas de tangol ${externalId}`, e);
    return null;
  }
}

interface Env {
  TANGOL_ENABLED?: string;
  GATEWAY_URL?: string;
  GATEWAY_SECRET?: string;
  TANGOL_LANGUAGE_CODE?: string;
  TANGOL_CURRENCY_CODE?: string;
}

/** Dependencias reales: pasarela firmada de Tangol y caché del borde (misma política que la ficha). */
// REQ-10959
export async function tangolRatesDeps(env: Env): Promise<TangolRatesDeps> {
  const [{ cached, cacheKey, POLICY }, { createTangolApi }, { tangolConfig }] = await Promise.all([
    import("@/cache/edge"),
    import("@/tangol/api"),
    import("@/tangol/lib/config"),
  ]);
  const config = tangolConfig(env);
  const api = config ? createTangolApi({ config, fetch }) : null;
  return {
    getRates: api
      ? (externalId) => api.getTourRates({ tourId: externalId, languageCode: env.TANGOL_LANGUAGE_CODE ?? "1", currency: env.TANGOL_CURRENCY_CODE ?? "0" })
      : null,
    cached: (key, load) => cached(cacheKey("reserva", { key }), POLICY.tourDetail, load),
    log: (donde, err) => console.error(donde, err instanceof Error ? err.message : err),
  };
}
