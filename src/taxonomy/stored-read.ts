/**
 * REQ-11445 (ola D5): versión vigente de la clasificación guardada para las páginas, o undefined si la lectura está
 * apagada (TAXONOMY_SYNC_ENABLED sin «guardar,leer»). Sin la versión, las páginas clasifican en memoria como hoy.
 */
import { DEFAULT_DICTIONARY, DEFAULT_MAPPINGS } from "./data";
import { DEFAULT_GATES } from "./lib/gates";
import { REGLAS_FIRMA } from "./lib/reglas-firma";
import { storedVersion, taxonomyStoreMode } from "./lib/stored";

// REQ-11445
export function storedReadVersion(env: { TAXONOMY_SYNC_ENABLED?: string }): string | undefined {
  return taxonomyStoreMode(env).leer ? storedVersion(DEFAULT_DICTIONARY, DEFAULT_MAPPINGS, DEFAULT_GATES, REGLAS_FIRMA) : undefined;
}
