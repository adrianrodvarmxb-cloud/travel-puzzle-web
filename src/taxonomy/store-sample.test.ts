// REQ-12469: la muestra de paridad elige los ids antes de unir (leía 59,422 filas por corrida en producción).
// npx vitest run src/taxonomy/store-sample.test.ts
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { createStoreRepo, type StoreD1 } from "./store-repository";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => Record<string, unknown>[] } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };

function db() {
  const d = new DatabaseSync(":memory:");
  d.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY, "providerId" TEXT, "categoryId" TEXT, "cityId" TEXT, "priceValue" REAL, "durationMinutes" INTEGER, "guideLanguages" TEXT, "updatedAt" TEXT, "isActive" INTEGER NOT NULL);
    CREATE INDEX "Tour_isActive_idx" ON "Tour"("isActive");
    CREATE TABLE "City"("id" TEXT PRIMARY KEY, "translations" TEXT);
    CREATE TABLE "TourTranslation"("tourId" TEXT NOT NULL, "language" TEXT NOT NULL, "title" TEXT);
    CREATE UNIQUE INDEX "tt" ON "TourTranslation"("tourId","language");
    CREATE TABLE "ExperienceClass"("experienceKind" TEXT NOT NULL, "experienceId" TEXT NOT NULL, "version" TEXT NOT NULL, "inputHash" TEXT, "sourceUpdatedAt" TEXT, "formato" TEXT, "seccion" TEXT, "guiaEnPersona" INTEGER, "temas" TEXT, "atributos" TEXT, PRIMARY KEY("experienceKind","experienceId"));
    CREATE INDEX "ExperienceClass_version" ON "ExperienceClass"("version");`);
  // 20 tours: los pares activos; el 18 con clasificación de otra versión.
  for (let i = 0; i < 20; i++) {
    const id = `t${String(i).padStart(2, "0")}`;
    d.exec(`INSERT INTO "Tour"("id","isActive") VALUES ('${id}',${i % 2 ? 0 : 1});
      INSERT INTO "ExperienceClass"("experienceKind","experienceId","version") VALUES ('tour','${id}','${i === 18 ? "v0" : "v1"}');`);
  }
  return d;
}

describe("REQ-12469 muestra de la clasificación guardada", () => {
  it("REQ-12469, REQ-12546: solo devuelve tours activos de la versión, hasta n, y entra a Tour por llave, sin recorrerlo", async () => {
    const d = db();
    let sql = "", args: unknown[] = [];
    const repo = createStoreRepo({ prepare: (s: string) => ({ bind: (...v: unknown[]) => ({ all: async () => { sql = s; args = v; return { results: d.prepare(s).all(...v) }; } }) }) } as unknown as StoreD1);
    const todos = await repo.sample("v1", 100);
    expect(todos.map((r) => r.id).sort()).toEqual(["t00", "t02", "t04", "t06", "t08", "t10", "t12", "t14", "t16"]);
    expect((await repo.sample("v1", 3)).length).toBeLessThanOrEqual(3);
    // REQ-12546: un pivote al final da la vuelta al principio, y el bloque sale por la llave primaria.
    expect((await repo.sample("v1", 100, "t15")).map((r) => r.id).sort()).toEqual(todos.map((r) => r.id).sort());
    await repo.sample("v1", 3, "t00");
    const plan = d.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...args).map((r) => String(r.detail)).join(" | ");
    expect(plan).toMatch(/SEARCH t USING INDEX sqlite_autoindex_Tour_1 \(id=\?\)/);
    expect(plan).not.toMatch(/SCAN t\b|Tour_isActive_idx/);
    // REQ-12546: nada recorre la clasificación entera por versión (en producción eran 22 mil filas por corrida).
    expect(plan).toMatch(/experienceKind=\? AND experienceId>\?/);
    expect(plan).not.toContain("ExperienceClass_version");
  });
});
