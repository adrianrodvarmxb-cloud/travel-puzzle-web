/**
 * REQ-11454 (reporte de D1 del 17-12-2026, run 50067639290): las tarjetas de los viajes propios (`loadTripCards`) leían
 * Trip completo + Agency una vez por idioma (6 idiomas × centros de datos × 5 min): 7,052 lecturas × 413 filas = 2.9 M
 * filas al día. Raíz del dominio (I/O): las filas ya convertidas a viaje se guardan una vez SIN idioma, con la misma
 * frescura de los listados (`POLICY.toursList`, 5 min: un viaje editado en el gestor se ve igual de pronto que antes) y en
 * la caché local de cada centro de datos (no va a KV: el gate A de REQ-11002 deja KV solo para datos pesados).
 * REQ-11454 (20-12-2026, run 50587607436): por centro de datos se rearmaba 2,114 veces al día (3 páginas, 2.7 M filas). Son 4.6 MB
 * (dato pesado): va a KV (`KV_FAMILIES`) con candado global y rearmado en segundo plano; la frescura sigue en 5 min.
 */
import { cached, cacheKey, POLICY } from "@/cache/edge";
import type { CardSourcesMemo } from "./public-load"; // solo tipo: sin ciclo en tiempo de ejecución

// REQ-11454
export const tripCardSourcesMemo: CardSourcesMemo = (vis, load) =>
  cached(cacheKey("tripCardSources", { own: String(vis.own), transport: String(vis.transport), v: 1 }), POLICY.toursList, load, { swr: true });
