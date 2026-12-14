import { sqlValue, type Stmt } from "@/lib/d1/batch";
import type { TangolTourRow } from "./tour-rows";

/**
 * REQ-11432 / REQ-11435 (cita REQ-10598, decisión 20): temporada, popularidad y denominación original de la categoría
 * en las columnas de la migración 0047. Van en un UPDATE aparte por (proveedor, número), igual que `extra-sql.ts`, y
 * SOLO cuando el export de D1 confirma que las columnas existen (`metaColumnsPresent`): así el archivo .sql del sync
 * no falla entero si el código llega antes que la migración. Pura: devuelve sentencias.
 */
export const TANGOL_META_COLUMNS = ["seasonMonths", "providerPopularity", "providerTypeDesc", "providerSubTypeDesc"] as const;

type MetaRow = Pick<TangolTourRow, "providerId" | "externalId" | (typeof TANGOL_META_COLUMNS)[number]>;

// REQ-11432, REQ-11435
export function tangolMetaStatements(rows: readonly MetaRow[]): Stmt[] {
  const set = TANGOL_META_COLUMNS.map((c) => `"${c}" = ?`).join(", ");
  return rows.map((t) => ({
    sql: `UPDATE "Tour" SET ${set} WHERE "providerId" = ? AND "externalId" = ?`,
    params: [
      t.seasonMonths && t.seasonMonths.length ? JSON.stringify(t.seasonMonths) : null,
      sqlValue(t.providerPopularity), sqlValue(t.providerTypeDesc), sqlValue(t.providerSubTypeDesc),
      t.providerId, t.externalId,
    ],
  }));
}

/** Consulta del export (solo lectura) que dice qué columnas de la 0047 ya existen en "Tour". */
export const TOUR_META_COLUMNS_SQL = `SELECT "name" FROM pragma_table_info('Tour') WHERE "name" IN (${TANGOL_META_COLUMNS.map((c) => `'${c}'`).join(", ")})`;

/** true solo si el export trae las 4 columnas de la 0047; sin archivo o con alguna faltante, false. */
// REQ-11433
export function metaColumnsPresent(rows: readonly Record<string, unknown>[]): boolean {
  const names = new Set(rows.map((r) => String(r.name ?? "")));
  return TANGOL_META_COLUMNS.every((c) => names.has(c));
}
