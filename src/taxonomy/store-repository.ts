/**
 * REQ-10669 / REQ-10676 (ola D4): acceso a D1 de la clasificación guardada (tablas de la migración 0046). Solo lee Tour,
 * TourTranslation y City; solo escribe en ExperienceClass (una fila por tour, UPSERT) y ExperienceClassPass (bitácora).
 * Recibe la base por parámetro.
 */
import { runBatch, upsertRows, type D1Like as D1Batch } from "@/lib/d1/batch";
import type { PassInfo, StoredRow, StoreTourRow } from "./lib/stored";

type Stmt = { bind(...v: unknown[]): { all(): Promise<{ results: Record<string, unknown>[] }>; run(): Promise<unknown> } };
export interface StoreD1 extends D1Batch { prepare(sql: string): Stmt }

export type TourWithStored = StoreTourRow & { storedVersion: string | null; storedHash: string | null };
export type SampleRow = StoreTourRow & Pick<StoredRow, "version" | "inputHash" | "sourceUpdatedAt" | "formato" | "seccion" | "guiaEnPersona" | "temas" | "atributos">;

export interface StoreRepo {
  runningPass(): Promise<PassInfo | null>;
  lastDone(): Promise<PassInfo | null>;
  createPass(id: string, startedAt: string, version: string): Promise<void>;
  abortPass(id: string, note: string, now: string): Promise<void>;
  toursAfter(cursor: string, limit: number): Promise<TourWithStored[]>;
  writeRows(rows: StoredRow[]): Promise<void>;
  advance(passId: string, cursor: string, written: number, skipped: number): Promise<void>;
  sample(version: string, n: number, pivote?: string): Promise<SampleRow[]>;
  invalidate(ids: string[]): Promise<void>;
  finishPass(id: string, f: { status: "done" | "aborted"; mismatches: number; note: string | null; now: string }): Promise<void>;
}

const toPass = (r: Record<string, unknown> | undefined): PassInfo | null =>
  r ? { id: String(r.id), status: r.status as PassInfo["status"], startedAt: String(r.startedAt), cursor: String(r.cursor ?? ""), version: String(r.version) } : null;

const TOUR_COLS = `t."id", t."providerId", t."categoryId", t."priceValue", t."durationMinutes", t."guideLanguages", t."updatedAt",
  es."title" AS "titleEs", en."title" AS "titleEn", c."translations" AS "cityTr"`;
const TOUR_JOINS = `FROM "Tour" t
  LEFT JOIN "City" c ON c."id" = t."cityId"
  LEFT JOIN "TourTranslation" es ON es."tourId" = t."id" AND es."language" = 'es'
  LEFT JOIN "TourTranslation" en ON en."tourId" = t."id" AND en."language" = 'en'`;

const COLS = ["experienceKind", "experienceId", "version", "inputHash", "sourceUpdatedAt", "formato", "seccion", "guiaEnPersona", "temas", "atributos", "computedAt"] as const;

export function createStoreRepo(db: StoreD1): StoreRepo {
  const all = async (sql: string, ...v: unknown[]) => (await db.prepare(sql).bind(...v).all()).results;
  const run = (sql: string, ...v: unknown[]) => db.prepare(sql).bind(...v).run();
  return {
    async runningPass() { return toPass((await all(`SELECT * FROM "ExperienceClassPass" WHERE "status"='running' ORDER BY "startedAt" DESC LIMIT 1`))[0]); },
    async lastDone() { return toPass((await all(`SELECT * FROM "ExperienceClassPass" WHERE "status"='done' ORDER BY "startedAt" DESC LIMIT 1`))[0]); },
    async createPass(id, startedAt, version) { await run(`INSERT INTO "ExperienceClassPass" ("id","startedAt","version") VALUES (?,?,?)`, id, startedAt, version); },
    async abortPass(id, note, now) { await run(`UPDATE "ExperienceClassPass" SET "status"='aborted',"note"=?,"finishedAt"=? WHERE "id"=?`, note, now, id); },
    async toursAfter(cursor, limit) {
      // REQ-11454: «+» = recorre la llave primaria desde el cursor (sin él, D1 leía y ordenaba todos los activos: 58,087 filas por tanda).
      return (await all(
        `SELECT ${TOUR_COLS}, ec."version" AS "storedVersion", ec."inputHash" AS "storedHash"
         ${TOUR_JOINS}
         LEFT JOIN "ExperienceClass" ec ON ec."experienceKind" = 'tour' AND ec."experienceId" = t."id"
         WHERE +t."isActive" = 1 AND t."id" > ? ORDER BY t."id" LIMIT ?`, cursor, limit,
      )) as unknown as TourWithStored[];
    },
    async writeRows(rows) {
      const values = rows.map((r) => COLS.map((c) => r[c]));
      await runBatch(db, upsertRows("ExperienceClass", [...COLS], values, ["experienceKind", "experienceId"], COLS.slice(2) as unknown as string[]));
    },
    async advance(passId, cursor, written, skipped) {
      await run(`UPDATE "ExperienceClassPass" SET "cursor"=?,"written"="written"+?,"skipped"="skipped"+? WHERE "id"=?`, cursor, written, skipped, passId);
    },
    async sample(version, n, pivote = crypto.randomUUID()) {
      // REQ-12546: los ids son UUID al azar, así que un bloque desde un pivote al azar ya es una muestra al azar.
      // Se lee por llave (unas 4 mil filas); elegir por índice de versión y sortear leía 22 mil. Doble por los apagados.
      const bloque = async (desde: string) => (await all(
        `SELECT ${TOUR_COLS}, ec."version", ec."inputHash", ec."sourceUpdatedAt", ec."formato", ec."seccion", ec."guiaEnPersona", ec."temas", ec."atributos"
         ${TOUR_JOINS}
         JOIN "ExperienceClass" ec ON ec."experienceKind" = 'tour' AND ec."experienceId" = t."id"
         WHERE t."id" IN (SELECT "experienceId" FROM "ExperienceClass" WHERE "experienceKind" = 'tour' AND "experienceId" >= ? AND +"version" = ? ORDER BY "experienceId" LIMIT ?)
           AND +t."isActive" = 1 AND +ec."version" = ? LIMIT ?`, desde, version, n * 2, version, n,
      )) as unknown as SampleRow[];
      const rows = await bloque(pivote);
      if (rows.length >= n) return rows;
      const vuelta = (await bloque("")).filter((r) => !rows.some((x) => x.id === r.id));
      return [...rows, ...vuelta].slice(0, n);
    },
    async invalidate(ids) {
      for (let i = 0; i < ids.length; i += 90) {
        const chunk = ids.slice(i, i + 90);
        await run(`UPDATE "ExperienceClass" SET "inputHash"='' WHERE "experienceKind"='tour' AND "experienceId" IN (${chunk.map(() => "?").join(",")})`, ...chunk);
      }
    },
    async finishPass(id, f) {
      await run(`UPDATE "ExperienceClassPass" SET "status"=?,"mismatches"=?,"note"=?,"finishedAt"=? WHERE "id"=?`, f.status, f.mismatches, f.note, f.now, id);
    },
  };
}
