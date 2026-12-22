/**
 * REQ-048: búsqueda de texto completo con FTS5 en D1. Puro: arma la consulta y el SQL.
 * FTS5 da relevancia (bm25), prefijo y búsqueda sin acentos; no corrige errores de dedo.
 */
import { searchTokens, singular, STOPWORDS } from "./words";

export const MAX_WORDS = 8;

/** Texto del usuario → consulta FTS5 segura: solo letras y números, cada palabra entre comillas y por prefijo. */
// REQ-048
export function ftsQuery(text: string): string | null {
  const words = (text ?? "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];
  const list = words.slice(0, MAX_WORDS);
  return list.length ? list.map((w) => `"${w}"*`).join(" ") : null;
}

/**
 * REQ-122 (gates 5 nov 2026, Gate 2 = A): consultas FTS5 en orden; se usa la primera que traiga algo.
 * 1) palabra exacta (con su singular simple: "tours" → "tours" OR "tour"); 2) prefijo solo en la última palabra
 * (se está escribiendo); 3) respaldo: prefijo en todas. Con destino (Gate 1), cada consulta se limita a la columna
 * del lugar para que el resto del texto se busque dentro de ese destino.
 */
// REQ-122
export function ftsQueries(text: string, place?: string | null): string[] {
  const all = searchTokens(text);
  const content = all.filter((w) => !STOPWORDS.has(w));
  const words = (content.length ? content : all).slice(0, MAX_WORDS);
  if (!words.length) return [];
  const exact = (w: string) => { const s = singular(w); return s ? `("${w}" OR "${s}")` : `"${w}"`; };
  const prefix = (w: string) => `"${w}"*`;
  const head = words.slice(0, -1).map(exact);
  const last = words[words.length - 1];
  const where = place ? searchTokens(place).join(" ") : "";
  // AND explícito: FTS5 no acepta AND implícito después de un grupo entre paréntesis
  const scope = where ? [`place : "${where}"`] : [];
  const list = [words.map(exact), [...head, prefix(last)], words.map(prefix)].map((q) => [...q, ...scope].join(" AND "));
  return [...new Set(list)];
}

/** Llenado completo de una vez, como en la migración 0011. En producción se usa `rangeInsertSql` (REQ-11722). */
export const REBUILD_SQL = [
  `DELETE FROM "TourSearch"`,
  `INSERT INTO "TourSearch" ("tourId", "language", "title", "brief", "place")
   SELECT tr."tourId", tr."language", tr."title", COALESCE(tr."brief", ''),
          COALESCE((SELECT group_concat(value, ' ') FROM json_each(c."translations")), '') || ' ' ||
          COALESCE((SELECT group_concat(value, ' ') FROM json_each(co."translations")), '')
   FROM "TourTranslation" tr
   JOIN "Tour" t ON t."id" = tr."tourId" AND t."isActive" = 1
   LEFT JOIN "City" c ON c."id" = t."cityId"
   LEFT JOIN "Country" co ON co."id" = t."countryId"`,
];

/**
 * REQ-11722: el índice se rehace por tramos de `TourTranslation.rowid` (TourSearch.rowid = ese rowid), cada tramo en
 * una transacción. CROSS JOIN y `+` obligan a recorrer por rowid: sin eso el planificador entra por
 * `Tour_isActive_idx` y lee todos los tours en cada tramo. Los nombres del lugar se leen una sola vez y entran como
 * JSON { id: nombres } (?3 ciudades, ?4 países): con json_each por fila cada tramo leía 14 filas por traducción.
 * Con `stem`, ?5 es un JSON { rowid: raíces }.
 */
export const RANGE_ROWS = 2000;
export const RANGE_DELETE_SQL = `DELETE FROM "TourSearch" WHERE rowid BETWEEN ?1 AND ?2`;
export const placeNamesSql = (table: "City" | "Country") => `SELECT "id", (SELECT group_concat(value, ' ') FROM json_each(x."translations")) AS "names" FROM "${table}" x`;
const byKey = (param: string, key: string) => `COALESCE(json_extract(${param}, '$."' || ${key} || '"'), '')`;
export const rangeInsertSql = (stem: boolean) => `INSERT INTO "TourSearch" (rowid, "tourId", "language", "title", "brief", "place"${stem ? ', "stem"' : ""})
   SELECT tr.rowid, tr."tourId", tr."language", tr."title", COALESCE(tr."brief", ''),
          ${byKey("?3", 't."cityId"')} || ' ' || ${byKey("?4", 't."countryId"')}${stem ? `, ${byKey("?5", "tr.rowid")}` : ""}
   FROM "TourTranslation" tr
   CROSS JOIN "Tour" t ON t."id" = tr."tourId" AND +t."isActive" = 1
   WHERE tr.rowid BETWEEN ?1 AND ?2`;
/** REQ-11722: 1 fila si la primera traducción activa no está en el índice. Se llena de atrás hacia adelante, así que esa es la última en entrar. */
export const INDEX_INCOMPLETE_SQL = `SELECT f.r FROM (SELECT tr.rowid AS r FROM "TourTranslation" tr
   CROSS JOIN "Tour" t ON t."id" = tr."tourId" AND +t."isActive" = 1 ORDER BY tr.rowid LIMIT 1) f
   WHERE NOT EXISTS (SELECT 1 FROM "TourSearch" s WHERE s.rowid = f.r)`;

/**
 * REQ-11454: coincidencias que se agrupan. «tour» está en casi todas las filas: agruparlas todas leía 57,989 filas por
 * búsqueda; con las 2,000 más relevantes, 5,256. Alcanzan para los 1,000 de `SEARCH_LIMIT` (medido: «tour», «city» y «free» lo llenan).
 */
export const MAX_MATCHES = 2000;

/** Ids por relevancia; busca en todos los idiomas y pone primero lo que coincide en el idioma del visitante. */
export const SEARCH_SQL = `SELECT "tourId" FROM (SELECT "tourId", "language", rank AS "score" FROM "TourSearch" WHERE "TourSearch" MATCH ?1 ORDER BY rank LIMIT ${MAX_MATCHES})
  GROUP BY "tourId" ORDER BY MAX("language" = ?2) DESC, MIN("score") LIMIT ?3`;

/** Interruptor SEARCH_V2_ENABLED (apagado por defecto). */
export const isSearchV2 = (v: string | undefined) => v === "true";

/** Si FTS no encontró nada o falló, se usa la búsqueda por palabras de siempre (nunca una página vacía por un índice vacío). */
// REQ-048
export const rankedOrFallback = (ids: string[] | null | undefined): string[] | null => (ids && ids.length ? ids : null);
