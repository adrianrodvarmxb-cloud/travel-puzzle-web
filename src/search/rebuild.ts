/** REQ-048/365: qué reconstrucción del índice corre al cerrar el sync (ninguna, la de siempre o con raíces). */
import { isSearchV2 } from "./lib/fts-query";
import { isSearchStem } from "./lib/fts-stem";
import { rebuildTourSearch, searchIndexIncomplete, type D1Batch } from "./fts-search";

type Env = Record<string, string | undefined>;

export function searchRebuilder(env: Env, db: () => unknown): (() => Promise<void>) | undefined {
  if (!isSearchV2(env.SEARCH_V2_ENABLED)) return undefined;
  return async () => {
    const r = await rebuildTourSearch(db() as D1Batch, { stem: isSearchStem(env.SEARCH_STEM_ENABLED) });
    console.log(`[busqueda] índice rehecho: ${r.stems} filas en español con raíz`);
  };
}

/** Minuto de cada hora en que se revisa: si algo falla siempre, son 24 intentos al día y no 1,440. */
export const REPAIR_MINUTE = 40;

/** Rellena el índice si quedó vacío o a medias, sin esperar al sync del día siguiente (INC-042). */
// REQ-11722
export async function repairSearchIndex(env: Env, db: () => unknown, now: Date): Promise<"off" | "ok" | "rebuilt"> {
  const rebuild = searchRebuilder(env, db);
  if (!rebuild || now.getUTCMinutes() !== REPAIR_MINUTE) return "off";
  if (!(await searchIndexIncomplete(db() as D1Batch))) return "ok";
  console.error("[busqueda] índice vacío o a medias: se rehace");
  await rebuild();
  return "rebuilt";
}
