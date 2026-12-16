/** REQ-049: repositorio de salidas en D1 (SQL directo, fechas en el formato de Prisma). */
import type { DeparturesRepo } from "./sync";
import { sqlDate } from "@/lib/d1/batch";

type D1 = { prepare(sql: string): { bind(...v: unknown[]): { all(): Promise<{ results: Record<string, unknown>[] }>; run(): Promise<unknown> } } };

/**
 * REQ-11449: la tanda de salidas por revisar. Antes era un solo SELECT con `IS NULL OR < ?` y
 * `ORDER BY … IS NOT NULL`, que no podía usar el índice (isActive, departuresCheckedAt) y leía todos
 * los tours activos (~10.6 mil filas) en cada corrida del cron, aunque no hubiera nada pendiente
 * (~18.7 M filas al día). Ahora son dos lecturas por índice (nunca revisados; luego los más viejos
 * antes de `?1`), cada una con su tope, unidas en el mismo orden de antes: lee como mucho 2 × tope.
 */
export const DUE_TOURS_SQL = `SELECT "id", "externalId" FROM (
  SELECT "id", "externalId", 0 AS "o", NULL AS "d" FROM (
    SELECT "id", "externalId" FROM "Tour" WHERE "isActive" = 1 AND "departuresCheckedAt" IS NULL LIMIT ?2)
  UNION ALL
  SELECT "id", "externalId", 1 AS "o", "departuresCheckedAt" AS "d" FROM (
    SELECT "id", "externalId", "departuresCheckedAt" FROM "Tour"
    WHERE "isActive" = 1 AND "departuresCheckedAt" < ?1 ORDER BY "departuresCheckedAt" LIMIT ?2)
) ORDER BY "o", "d" LIMIT ?2`;

export function createDeparturesRepo(db: D1): DeparturesRepo {
  return {
    async dueTours(limit, before) {
      const { results } = await db.prepare(
        DUE_TOURS_SQL).bind(sqlDate(before), limit).all();
      return results.map((r) => ({ id: String(r.id), externalId: Number(r.externalId) }));
    },
    async saveSummary(id, s, at) {
      await db.prepare(`UPDATE "Tour" SET "guideLanguages" = ?1, "departureDates" = ?2, "departuresSyncedAt" = ?3, "departuresCheckedAt" = ?3 WHERE "id" = ?4`)
        .bind(JSON.stringify(s.languages), JSON.stringify(s.dates), sqlDate(at), id).run();
    },
    async markChecked(id, at) {
      await db.prepare(`UPDATE "Tour" SET "departuresCheckedAt" = ?1 WHERE "id" = ?2`).bind(sqlDate(at), id).run();
    },
  };
}
