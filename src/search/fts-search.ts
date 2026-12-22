/** REQ-048: búsqueda FTS5 en D1. Recibe la base por parámetro (DIP); la ruta arma las dependencias. */
import { ftsQueries, INDEX_INCOMPLETE_SQL, placeNamesSql, RANGE_ROWS, rangeChangedSql, ROWS_DELETE_SQL, rowsInsertSql, SEARCH_SQL } from "./lib/fts-query";
import { ftsStemQueries, SEARCH_STEM_SQL, STEM_SOURCE_SQL, stemText } from "./lib/fts-stem";
import type { SynonymMap } from "./lib/synonyms";

export interface D1Like {
  prepare(sql: string): { bind(...v: unknown[]): { all(): Promise<{ results: Record<string, unknown>[] }>; run(): Promise<unknown> } };
}

export const SEARCH_LIMIT = 1000;

/**
 * Ids de tours por relevancia, o null si el texto no tiene palabras buscables.
 * REQ-122: prueba las consultas en orden (exacta → prefijo en la última → prefijo en todas) y se queda con la
 * primera que encuentre algo; `place` limita la búsqueda a un destino (columna del lugar).
 */
// REQ-048 REQ-122
export async function searchTourIds(db: D1Like, language: string, text: string, limit = SEARCH_LIMIT, place?: string | null): Promise<string[] | null> {
  const queries = ftsQueries(text, place);
  if (!queries.length) return null;
  for (const q of queries) {
    const { results } = await db.prepare(SEARCH_SQL).bind(q, language, limit).all();
    if (results.length) return results.map((r) => String(r.tourId));
  }
  return [];
}

/** D1 con `batch` (varias sentencias en una transacción). */
export interface D1Batch extends D1Like {
  batch(statements: unknown[]): Promise<unknown>;
}

/**
 * Pone al día el índice (después del sync diario): solo escribe las filas que faltan, sobran o cambiaron. Cada tramo
 * se cambia en una transacción: si uno falla, ese tramo conserva lo anterior y el buscador nunca se queda vacío. Con `stem` guarda las raíces en español (columna de la 0025).
 */
// REQ-048 REQ-365 REQ-11722 REQ-11454
export async function rebuildTourSearch(db: D1Batch, { stem = false, size = RANGE_ROWS } = {}): Promise<{ stems: number }> {
  const { results } = await db.prepare(`SELECT MAX(rowid) AS "max" FROM "TourTranslation"`).bind().all();
  const max = Number(results[0]?.max ?? 0);
  const names = async (table: "City" | "Country") =>
    JSON.stringify(Object.fromEntries((await db.prepare(placeNamesSql(table)).bind().all()).results.map((r) => [String(r.id), String(r.names ?? "")])));
  const places = [await names("City"), await names("Country")];
  let stems = 0;
  // lo que sobra después de la última traducción
  await db.prepare(`DELETE FROM "TourSearch" WHERE rowid > ?1`).bind(max).run();
  for (let from = Math.floor(max / size) * size; from >= 0; from -= size) {
    const range = [from, from + size - 1];
    const source: unknown[] = [...places];
    if (stem) {
      const { results: es } = await db.prepare(STEM_SOURCE_SQL).bind(...range).all();
      stems += es.length;
      source.push(JSON.stringify(Object.fromEntries(es.map((r) => [String(r.rid), stemText(`${r.title ?? ""} ${r.brief ?? ""}`)]))));
    }
    const { results: changed } = await db.prepare(rangeChangedSql(stem)).bind(...source, ...range).all();
    if (!changed.length) continue;
    const rows = JSON.stringify(changed.map((r) => Number(r.rid)));
    await db.batch([db.prepare(ROWS_DELETE_SQL).bind(rows), db.prepare(rowsInsertSql(stem)).bind(...source, rows)]);
  }
  return { stems };
}

/** ¿El índice está vacío o a medias? Lee unas cuantas filas. */
// REQ-11722
export async function searchIndexIncomplete(db: D1Like): Promise<boolean> {
  return (await db.prepare(INDEX_INCOMPLETE_SQL).bind().all()).results.length > 0;
}

/** Una lista vacía con el índice vacío o a medias es una falla: si se guardara en la caché, esa búsqueda quedaría sin relevancia un día. */
// REQ-11722
export async function assertRealEmpty(db: D1Like, ids: string[]): Promise<string[]> {
  if (!ids.length && (await searchIndexIncomplete(db))) throw new Error("índice de búsqueda vacío o a medias");
  return ids;
}

// ── S6 (REQ-363…365): raíz y sinónimos, tras SEARCH_STEM_ENABLED ─────────────────────────────────────────────

/** Como searchTourIds, con raíz y sinónimos (requiere la columna stem). */
// REQ-363 REQ-364
export async function searchTourIdsStem(db: D1Like, language: string, text: string, synonyms: SynonymMap, limit = SEARCH_LIMIT, place?: string | null): Promise<string[] | null> {
  const queries = ftsStemQueries(text, place, synonyms);
  if (!queries.length) return null;
  for (const q of queries) {
    const { results } = await db.prepare(SEARCH_STEM_SQL).bind(q, language, limit).all();
    if (results.length) return results.map((r) => String(r.tourId));
  }
  return [];
}
