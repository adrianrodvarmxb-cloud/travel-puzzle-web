// npx vitest run src/agente/zonas.test.ts
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { zonasDeViajes, type D1Zonas } from "./zonas";

type Db = { exec(q: string): void; prepare(q: string): { all(...v: string[]): unknown[] } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };

describe("zonasDeViajes", () => {
  it("REQ-12341: viaje por su primer país y ciudad, tour por la suya; desconocido, null", async () => {
    const sql = new DatabaseSync(":memory:");
    sql.exec(`CREATE TABLE "Trip" ("id" TEXT, "countries" TEXT, "cities" TEXT); CREATE TABLE "Tour" ("id" TEXT, "countryId" INTEGER, "cityId" INTEGER);
      CREATE TABLE "Country" ("id" INTEGER, "iso2" TEXT); CREATE TABLE "City" ("id" INTEGER, "slug" TEXT);
      INSERT INTO "Trip" VALUES ('china', '["CN"]', '["Beijing","Shanghai"]'), ('ny', '["US"]', '["Nueva York"]'), ('zz', '["ZZ"]', '[]');
      INSERT INTO "Country" VALUES (1, 'CL'); INSERT INTO "City" VALUES (2, 'isla-de-pascua'); INSERT INTO "Tour" VALUES ('rapa', 1, 2);`);
    const db: D1Zonas = { prepare: (q) => ({ bind: (...v) => ({ all: async <T,>() => ({ results: sql.prepare(q).all(...(v as string[])) as T[] }) }) }) };
    const muchos = Array.from({ length: 60 }, (_, i) => `x${i}`);
    expect(await zonasDeViajes(db, ["china", "ny", "zz", "rapa", "", ...muchos])).toEqual(new Map([["china", "Asia/Shanghai"], ["ny", "America/New_York"], ["zz", null], ["rapa", "Pacific/Easter"]]));
  });
});
