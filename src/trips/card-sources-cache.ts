/**
 * REQ-11454 (reporte de D1 del 17-12-2026, run 50067639290): las tarjetas de los viajes propios (`loadTripCards`) leían
 * Trip completo + Agency una vez por idioma (6 idiomas × centros de datos × 5 min): 7,052 lecturas × 413 filas = 2.9 M
 * filas al día. Raíz del dominio (I/O): las filas ya convertidas a viaje se guardan una vez SIN idioma, con la misma
 * frescura de los listados (`POLICY.toursList`, 5 min: un viaje editado en el gestor se ve igual de pronto que antes) y en
 * la caché local de cada centro de datos (no va a KV: el gate A de REQ-11002 deja KV solo para datos pesados).
 */
import { cached, cacheKey, POLICY } from "@/cache/edge";
import type { CardSourcesMemo } from "./public-load"; // solo tipo: sin ciclo en tiempo de ejecución

// REQ-11454
export const tripCardSourcesMemo: CardSourcesMemo = (vis, load) =>
  cached(cacheKey("tripCardSources", { own: String(vis.own), transport: String(vis.transport), v: 1 }), POLICY.toursList, load);
