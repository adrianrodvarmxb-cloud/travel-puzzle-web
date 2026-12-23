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

/** Llenado completo de una vez, como en la migración 0011. En producción se usa `rangeChangedSql` (REQ-11722). */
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
 * REQ-11722: el índice se pone al día por tramos de `TourTranslation.rowid` (TourSearch.rowid = ese rowid), cada tramo
 * en una transacción. CROSS JOIN y `+` obligan a recorrer por rowid: sin eso el planificador entra por
 * `Tour_isActive_idx` y lee todos los tours en cada tramo. Los nombres del lugar se leen una sola vez y entran como
 * JSON { id: nombres } (?1 ciudades, ?2 países): con json_each por fila cada tramo leía 14 filas por traducción.
 * Con `stem`, ?3 es un JSON { rowid: raíces }.
 * REQ-11454: solo se borran y escriben las filas que cambiaron; reemplazarlas todas leía ~2.5 M filas cada noche.
 */
export const RANGE_ROWS = 2000;
export const placeNamesSql = (table: "City" | "Country") => `SELECT "id", (SELECT group_concat(value, ' ') FROM json_each(x."translations")) AS "names" FROM "${table}" x`;
const byKey = (param: string, key: string) => `COALESCE(json_extract(${param}, '$."' || ${key} || '"'), '')`;
const columns = (stem: boolean) => `"tourId", "language", "title", "brief", "place"${stem ? ', "stem"' : ""}`;
/** Lo que debe decir el índice, con las filas que elija `where`. */
const wantedSql = (stem: boolean, where: string) => `SELECT tr.rowid AS "rid", tr."tourId", tr."language", tr."title", COALESCE(tr."brief", '') AS "brief",
          ${byKey("?1", 't."cityId"')} || ' ' || ${byKey("?2", 't."countryId"')} AS "place"${stem ? `, ${byKey("?3", "tr.rowid")} AS "stem"` : ""}
   FROM "TourTranslation" tr
   CROSS JOIN "Tour" t ON t."id" = tr."tourId" AND +t."isActive" = 1
   WHERE tr.rowid ${where}`;
const between = (stem: boolean) => (stem ? "BETWEEN ?4 AND ?5" : "BETWEEN ?3 AND ?4");
/** D1 manda los números de JS como REAL y FTS5 ignora un límite de rowid que no sea entero: sin CAST recorre todo el índice (53,730 filas en vez de 1,796 por tramo, medido el 23-12). */
const ftsInt = (param: string) => `CAST(${param} AS INTEGER)`;
const ftsBetween = (from: string, to: string) => `BETWEEN ${ftsInt(from)} AND ${ftsInt(to)}`;
/** Lo que sobra después de la última traducción. */
export const TAIL_DELETE_SQL = `DELETE FROM "TourSearch" WHERE rowid > ${ftsInt("?1")}`;
/** Filas del tramo que faltan, sobran o cambiaron: las iguales salen dos veces (lo que debe decir y lo que dice). */
export const rangeChangedSql = (stem: boolean) => `SELECT DISTINCT "rid" FROM (${wantedSql(stem, between(stem))}
   UNION ALL SELECT rowid, ${columns(stem)} FROM "TourSearch" WHERE rowid ${stem ? ftsBetween("?4", "?5") : ftsBetween("?3", "?4")})
   GROUP BY "rid", ${columns(stem)} HAVING COUNT(*) = 1`;
export const ROWS_DELETE_SQL = `DELETE FROM "TourSearch" WHERE rowid IN (SELECT value FROM json_each(?1))`;
export const rowsInsertSql = (stem: boolean) => `INSERT INTO "TourSearch" (rowid, ${columns(stem)})
   ${wantedSql(stem, `IN (SELECT value FROM json_each(${stem ? "?4" : "?3"}))`)}`;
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
