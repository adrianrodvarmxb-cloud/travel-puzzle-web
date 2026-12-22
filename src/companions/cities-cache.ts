/**
 * REQ-11454 (reporte de D1 del 17-12-2026, run 50067639290): las ciudades de Big Bus y demás complementos en modo
 * solicitud se leían de D1 en cada visita a una ciudad de /destinos, /traslados y /arma-tu-viaje, sin caché: 6,042 lecturas
 * al día × 558 filas (Trip + Agency) = 3.4 M filas. Raíz del dominio (I/O): la llave no lleva idioma; 3 h
 * (`POLICY.companionCities`) en la caché local de cada centro de datos (no va a KV: el gate A de REQ-11002 deja KV solo
 * para datos pesados), así un viaje recién publicado anuncia su ciudad a la vez que su página de /destinos.
 */
import { cached, cacheKey, POLICY } from "@/cache/edge";
import type { CitiesMemo } from "./load";

// REQ-11454
export const providerCitiesMemo: CitiesMemo = (provider, load) =>
  cached(cacheKey("providerCities", { provider, v: 1 }), POLICY.companionCities, load, { swr: true });
