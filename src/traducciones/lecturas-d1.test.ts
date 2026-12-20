// REQ-11454: el cron de traducciones (cada 3 min) recorría todos los tours activos por el índice de isActive
// (19,980 filas leídas en producción para devolver 5); por el índice de proveedor lee solo los de Tangol (11,508).
// npx vitest run src/traducciones/lecturas-d1.test.ts
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { SQL_TOURS_FALTANTES, SQL_PAGINA_TOURS, SQL_CONTAR_TOURS, SQL_TOURS_SIN_INGLES } from "./lib/tangol";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => Record<string, unknown>[] } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };

function db() {
  const d = new DatabaseSync(":memory:");
  // Índices como en producción (D1 sin estadísticas).
  // REQ-11704: columnas reales de "Tour" (includes, excludes, meetingPoint, providerNotes) que ahora lee el cron.
  d.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY, "providerId" TEXT NOT NULL, "externalId" INTEGER NOT NULL, "isActive" INTEGER NOT NULL, "slug" TEXT, "includes" TEXT NOT NULL DEFAULT '[]', "excludes" TEXT, "meetingPoint" TEXT, "providerNotes" TEXT);
    CREATE UNIQUE INDEX "Tour_providerId_externalId_key" ON "Tour"("providerId", "externalId");
    CREATE INDEX "Tour_isActive_idx" ON "Tour"("isActive");
    CREATE TABLE "TourTranslation"("id" TEXT PRIMARY KEY, "tourId" TEXT NOT NULL, "language" TEXT NOT NULL, "title" TEXT NOT NULL, "brief" TEXT, "description" TEXT, "url" TEXT NOT NULL, "srcHash" TEXT);
    CREATE UNIQUE INDEX "TourTranslation_tourId_language_key" ON "TourTranslation"("tourId", "language");`);
  return d;
}

describe("cron de traducciones: lecturas de D1", () => {
  it("REQ-11454 REQ-11694: faltantes, sin inglés, página y conteo buscan por el índice de proveedor, no por el de isActive", () => {
    const d = db();
    for (const [sql, args] of [[SQL_TOURS_FALTANTES, [5]], [SQL_TOURS_SIN_INGLES, [5]], [SQL_PAGINA_TOURS, [40, 0]], [SQL_CONTAR_TOURS, []]] as const) {
      const plan = d.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...args).map((r) => String(r.detail)).join(" | ");
      expect(plan).toMatch(/SEARCH t USING INDEX Tour_providerId_externalId_key/);
      expect(plan).not.toMatch(/Tour_isActive_idx/);
    }
  });
});
