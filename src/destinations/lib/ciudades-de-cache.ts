/**
 * REQ-11310 (presupuesto D1 en rojo, run 48901935439): el middleware de destinos consultaba D1 por las ciudades de un
 * viaje propio en CADA visita a su URL (18,242 veces al día; el middleware corre antes de cualquier caché de página).
 * Las ciudades con slug cambian solo con el sync diario (el slug, una vez puesto, no cambia), así que se sirven de la
 * caché compartida (L1 del isolate + Cache API del centro de datos). Puro: la caché se inyecta.
 * Familia propia (`ciudadesDeViaje`): no entra al tope de L1 de `destinos` (REQ-10994). REQ-11454: va a KV (~2,400 lecturas al día × 220 filas por centro de datos).
 */
import { cacheKey } from "@/cache/lib/shared-cache";
import type { DestinationsRepo } from "../repository";

export const CITIES_OF_FAMILY = "ciudadesDeViaje";

/** Cache inyectable: misma llave = misma copia; `load` solo corre si no hay copia vigente. */
export type CacheFn = <T>(key: string, load: () => Promise<T>) => Promise<T>;

// REQ-11310: la llave no depende del orden, mayúsculas ni repetidos de los países del viaje.
export function citiesOfKeyParts(iso2: readonly string[]): { v: string; iso2: string } {
  const set = [...new Set(iso2.map((x) => x.trim().toUpperCase()).filter(Boolean))].sort();
  return { v: "1", iso2: set.join(",") };
}

// REQ-11310
export function withCachedCitiesOf(repo: DestinationsRepo, cache: CacheFn): DestinationsRepo {
  return {
    ...repo,
    async citiesOf(iso2) {
      const parts = citiesOfKeyParts(iso2);
      if (!parts.iso2) return [];
      return cache(cacheKey(CITIES_OF_FAMILY, parts), () => repo.citiesOf(parts.iso2.split(",")));
    },
  };
}
