/**
 * Cableado real de la carga de disponibilidad (REQ-3468): caché compartida de Cloudflare y tarifas del
 * proveedor por la pasarela. Es la única pieza que toca el mundo exterior; la lógica vive en
 * `availability.ts` y en `lib/`, que se prueban con dependencias de mentira (como `src/trips/cross-sell-deps.ts`).
 *
 * Con `TANGOL_ENABLED` apagado, `tangolConfig` devuelve null y `rangeRates` queda en null: no se llama a
 * nadie y la ficha se pinta sin calendario.
 *
 * REQ-10960: las tarifas se piden igual que el sync y la página de reserva (`tangolRatesRequest`: USD e idioma del
 * catálogo; con la moneda «0» Tangol contesta en ARS y el «desde» del calendario salía en otra moneda que la ficha).
 * El `fetch` llega por parámetro (DIP) para probar el cableado sin red; en producción es el global.
 */
import { cached, cacheKey, POLICY } from "@/cache/edge";
import { createTangolApi } from "@/tangol/api";
import { tangolConfig } from "@/tangol/lib/config";
import { rangeRatesFromTangol } from "@/tangol/lib/rates";
import { tangolRatesRequest } from "@/tangol/lib/rates-request";
import type { AvailabilityDeps } from "./availability";

interface Env {
  TANGOL_ENABLED?: string;
  GATEWAY_URL?: string;
  GATEWAY_SECRET?: string;
  /** Códigos de idioma y moneda de Tangol; sin valor, los del catálogo (REQ-10960). Se ajustan sin tocar código. */
  TANGOL_LANGUAGE_CODE?: string;
  TANGOL_CURRENCY_CODE?: string;
}

// REQ-3468, REQ-10960
export function availabilityDeps(env: Env, today: string, io: { fetch: typeof fetch } = { fetch }): AvailabilityDeps {
  const config = tangolConfig(env);
  const api = config ? createTangolApi({ config, fetch: io.fetch }) : null;
  return {
    rangeRates: api
      ? async (externalId: number) => rangeRatesFromTangol(await api.getTourRates(tangolRatesRequest(env, externalId)))
      : null,
    // Una llamada por tour: la respuesta se comparte entre peticiones y centros de datos (REQ-032).
    cached: (key, load) => cached(cacheKey("disponibilidad", { key }), POLICY.tourDetail, load),
    today,
    log: (donde, err) => console.error(donde, err instanceof Error ? err.message : err),
  };
}
