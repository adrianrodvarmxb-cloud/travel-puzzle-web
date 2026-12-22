// REQ-11454: el cron de traducciones (cada 3 min) recorría todos los tours activos por el índice de isActive
// (19,980 filas leídas en producción para devolver 5); por el índice de proveedor lee solo los de Tangol (11,508).
// npx vitest run src/traducciones/lecturas-d1.test.ts
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { SQL_TOURS_FALTANTES, SQL_PAGINA_TOURS, SQL_CONTAR_TOURS, SQL_TOURS_SIN_INGLES, SQL_TOURS_DE_LISTA, SQL_IDS_FALTANTES, SQL_IDS_SIN_INGLES } from "./lib/tangol";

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

  it("REQ-11454: cada corrida lee por llave primaria solo los de la lista de la hora y descarta los ya traducidos", () => {
    const d = db();
    d.exec(`INSERT INTO "Tour"("id","providerId","externalId","isActive","slug") VALUES ('a','tangol',1,1,'a'),('b','tangol',2,1,'b'),('c','tangol',3,0,'c'),('d','tangol',4,1,'d'),('f','freetour',5,1,'f');
      INSERT INTO "TourTranslation" SELECT "id" || 'es', "id", 'es', "id", NULL, NULL, 'u', NULL FROM "Tour";
      INSERT INTO "TourTranslation" VALUES ('b-en','b','en','b',NULL,NULL,'u','h');`);
    const ids = (sql: string, ...v: unknown[]) => d.prepare(sql).all(...v).map((r) => r.id ?? r.tourId);
    expect(ids(SQL_IDS_SIN_INGLES, 60)).toEqual(["a", "d"]);
    expect(ids(SQL_IDS_FALTANTES, 60)).toEqual(["a", "b", "d"]);
    // La lista guardada es de antes: «b» ya tiene inglés y «c» se apagó.
    const lista = JSON.stringify(["a", "b", "c", "d"]);
    expect(ids(SQL_TOURS_DE_LISTA, lista, 1)).toEqual(["a", "d"]);
    expect(ids(SQL_TOURS_DE_LISTA, lista, 0)).toEqual(["a", "b", "d"]);
    const plan = d.prepare(`EXPLAIN QUERY PLAN ${SQL_TOURS_DE_LISTA}`).all(lista, 1).map((r) => String(r.detail)).join(" | ");
    expect(plan).toMatch(/SEARCH t USING INDEX sqlite_autoindex_Tour_1 \(id=\?\)/);
  });
});
