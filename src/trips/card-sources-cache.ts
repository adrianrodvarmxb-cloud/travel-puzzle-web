/**
 * REQ-11454 (reporte de D1 del 17-12-2026, run 50067639290): las tarjetas de los viajes propios (`loadTripCards`) leían
 * Trip completo + Agency una vez por idioma (6 idiomas × centros de datos × 5 min): 7,052 lecturas × 413 filas = 2.9 M
 * filas al día. Raíz del dominio (I/O): las filas ya convertidas a viaje se guardan una vez SIN idioma, con la misma
 * frescura de los listados (`POLICY.toursList`, 5 min: un viaje editado en el gestor se ve igual de pronto que antes) y en
 * la caché local de cada centro de datos (no va a KV: el gate A de REQ-11002 deja KV solo para datos pesados).
 * REQ-11454 (20-12-2026, run 50587607436): por centro de datos se rearmaba 2,114 veces al día (3 páginas, 2.7 M filas). Son 4.6 MB
 * (dato pesado): va a KV (`KV_FAMILIES`) con candado global y rearmado en segundo plano; la frescura sigue en 5 min.
 * REQ-11454 (23-12-2026, corrida 51217353741): KV tarda ~60 s en avisar de la copia nueva, así que con 5 min seguía en ~1,200
 * armados al día (0.7 M filas). Ahora cada 5 min solo se lee el sello (última edición, 1 fila) y las filas se vuelven a leer
 * si cambió. La hora de tope cubre lo que no mueve el sello: un viaje borrado o el nombre de la agencia.
 */
import { cached, cacheKey, POLICY } from "@/cache/edge";
import { getPrisma } from "@/lib/prisma";
import type { CardSourcesMemo } from "./public-load"; // solo tipo: sin ciclo en tiempo de ejecución

const HORA = { ttlSec: 3600, staleSec: 3600 };

/** Última edición de cualquier viaje (también al despublicar). */
async function ultimaEdicion(): Promise<string> {
  const r = await getPrisma().trip.findFirst({ orderBy: { updatedAt: "desc" }, select: { updatedAt: true } });
  return r ? r.updatedAt.toISOString() : "";
}

// REQ-11454
export const tripCardSourcesMemo: CardSourcesMemo = async (vis, load) => {
  const sello = await cached(cacheKey("tripSello", { v: 1 }), POLICY.toursList, ultimaEdicion);
  return cached(cacheKey("tripCardSources", { own: String(vis.own), transport: String(vis.transport), sello, v: 2 }), HORA, load, { swr: true });
};
