// REQ-11033 REQ-11529 / REQ-11427 REQ-11529: migración 0049, huella del español en "TourTranslation" (folio propio el 21-12-2026).
// npx vitest run src/traducciones/migration-0049.test.ts
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { SQL_GUARDAR, SQL_TOURS_FALTANTES, SQL_PAGINA_TOURS, SQL_CONTAR_TOURS, SQL_COLUMNA_HUELLA, tourDeFila } from "./lib/tangol";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => Record<string, unknown>[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const SQL = readFileSync("migrations/0049_tour_translation_huella.sql", "utf8");

function db() {
  const d = new DatabaseSync(":memory:");
  // REQ-11704: columnas reales de "Tour" (includes, excludes, meetingPoint, providerNotes) que ahora lee el cron.
  d.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY, "providerId" TEXT NOT NULL, "isActive" INTEGER NOT NULL, "slug" TEXT, "includes" TEXT NOT NULL DEFAULT '[]', "excludes" TEXT, "meetingPoint" TEXT, "providerNotes" TEXT);
    CREATE TABLE "TourTranslation"("id" TEXT PRIMARY KEY, "tourId" TEXT NOT NULL, "language" TEXT NOT NULL, "title" TEXT NOT NULL, "brief" TEXT, "description" TEXT, "url" TEXT NOT NULL);
    CREATE UNIQUE INDEX "TourTranslation_tourId_language_key" ON "TourTranslation"("tourId", "language");`);
  d.exec(`INSERT INTO "Tour" ("id", "providerId", "isActive", "slug") VALUES ('a', 'tangol', 1, 'cata'), ('b', 'tangol', 1, NULL), ('c', 'freetour', 1, 'free'), ('d', 'tangol', 0, 'baja');
    INSERT INTO "TourTranslation" VALUES ('1', 'a', 'es', 'Cata', 'Bodega', '<p>Uno</p>', '/destinos/ar/cafayate'), ('2', 'b', 'es', 'Sin slug', NULL, NULL, '/x'),
      ('3', 'c', 'es', 'Free', NULL, NULL, '/y'), ('4', 'a', 'it', 'Degustazione a mano', NULL, NULL, '/destinos/ar/cafayate');`);
  return d;
}

describe("REQ-11033: migración 0049 y SQL del cron de traducciones", () => {
  it("REQ-11529 REQ-11033: solo agrega la columna srcHash (TEXT, NULL) y el número 0049 es único", () => {
    const d = db();
    expect(d.prepare(SQL_COLUMNA_HUELLA).all()[0].n).toBe(0);
    d.exec(SQL);
    expect(d.prepare(SQL_COLUMNA_HUELLA).all()[0].n).toBe(1);
    expect(d.prepare(`SELECT "srcHash" FROM "TourTranslation"`).all().every((r) => r.srcHash === null)).toBe(true);
    const code = SQL.replace(/--[^\n]*/g, "");
    expect(code).not.toMatch(/^\s*(UPDATE|DELETE|INSERT|DROP|CREATE)\b/im);
    expect(code.match(/ALTER TABLE "TourTranslation" ADD COLUMN "srcHash" TEXT;/g)).toHaveLength(1);
    expect(readdirSync("migrations").filter((f) => f.startsWith("0049_"))).toEqual(["0049_tour_translation_huella.sql"]);
  });

  it("REQ-11529 REQ-11033: solo tours de Tangol activos y con slug; lee el español y los otros idiomas con su huella", () => {
    const d = db();
    d.exec(SQL);
    expect(d.prepare(SQL_CONTAR_TOURS).all()[0].n).toBe(1);
    const faltan = d.prepare(SQL_TOURS_FALTANTES).all(5).map(tourDeFila);
    expect(faltan).toEqual([{ tourId: "a", es: { title: "Cata", brief: "Bodega", description: "<p>Uno</p>", url: "/destinos/ar/cafayate" }, otras: [{ language: "it", srcHash: null }], practica: { includes: [], excludes: [], meetingPoint: null, providerNotes: null } }]); // REQ-11704: con sus piezas prácticas
    expect(d.prepare(SQL_PAGINA_TOURS).all(40, 0).map((r) => r.tourId)).toEqual(["a"]);
  });

  it("REQ-11529 REQ-11033: crea la fila nueva, actualiza la suya y nunca pisa la fila sin huella ni el español", () => {
    const d = db();
    d.exec(SQL);
    const guardar = (id: string, lang: string, title: string, h: string) => d.prepare(SQL_GUARDAR).run(id, "a", lang, title, null, null, "/destinos/ar/cafayate", h);
    guardar("n1", "en", "Tasting", "h1");
    guardar("n2", "en", "Wine tasting", "h2"); // español cambió: se actualiza su propia fila
    guardar("n3", "it", "Degustazione", "h2"); // fila sin huella (a mano): no se toca
    guardar("n4", "es", "Pisado", "h2"); // español: nunca
    const filas = Object.fromEntries(d.prepare(`SELECT "language", "title", "srcHash" FROM "TourTranslation" WHERE "tourId" = 'a'`).all().map((r) => [r.language, r]));
    expect(filas.en).toEqual({ language: "en", title: "Wine tasting", srcHash: "h2" });
    expect(filas.it).toEqual({ language: "it", title: "Degustazione a mano", srcHash: null });
    expect(filas.es).toEqual({ language: "es", title: "Cata", srcHash: null });
    expect(d.prepare(`SELECT COUNT(*) AS n FROM "TourTranslation" WHERE "tourId" = 'a'`).all()[0].n).toBe(3);
  });
});
