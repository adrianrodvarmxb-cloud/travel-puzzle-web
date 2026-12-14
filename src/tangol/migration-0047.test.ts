// REQ-11433: migración 0047, temporada, popularidad y denominación original de la categoría en "Tour".
// npx vitest run src/tangol/migration-0047.test.ts
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const SQL = readFileSync("migrations/0047_tour_temporada_popularidad.sql", "utf8");
const NUEVAS = { seasonMonths: "TEXT", providerPopularity: "INTEGER", providerTypeDesc: "TEXT", providerSubTypeDesc: "TEXT" };

function dbAntes() {
  const d = new DatabaseSync(":memory:");
  d.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY, "externalId" INTEGER NOT NULL, "providerId" TEXT NOT NULL DEFAULT 'freetour', "includes" TEXT NOT NULL)`);
  d.prepare(`INSERT INTO "Tour" ("id", "externalId", "providerId", "includes") VALUES ('a', 58, 'tangol', '[]')`).run();
  return d;
}
const columnas = (d: Db) => d.prepare(`PRAGMA table_info("Tour")`).all() as { name: string; type: string; notnull: number }[];

describe("REQ-11433 migración 0047: temporada, popularidad y categoría original en Tour", () => {
  it("REQ-11433: agrega las 4 columnas con su tipo, en NULL para las filas que ya existen", () => {
    const d = dbAntes();
    d.exec(SQL);
    const cols = columnas(d);
    for (const [c, tipo] of Object.entries(NUEVAS)) {
      const col = cols.find((x) => x.name === c);
      expect(col?.type).toBe(tipo);
      expect(col?.notnull).toBe(0);
    }
    expect(d.prepare(`SELECT "seasonMonths", "providerPopularity", "providerTypeDesc", "providerSubTypeDesc" FROM "Tour"`).all()).toEqual([
      { seasonMonths: null, providerPopularity: null, providerTypeDesc: null, providerSubTypeDesc: null },
    ]);
  });

  it("REQ-11433: solo agrega columnas (sin UPDATE, DELETE, INSERT, DROP ni CREATE) y el número 0047 es único", () => {
    const code = SQL.replace(/--[^\n]*/g, "");
    expect(code).not.toMatch(/^\s*(UPDATE|DELETE|INSERT|DROP|CREATE)\b/im);
    expect(code.match(/ALTER TABLE "Tour" ADD COLUMN/g)).toHaveLength(4);
    expect(readdirSync("migrations").filter((f) => f.startsWith("0047_"))).toEqual(["0047_tour_temporada_popularidad.sql"]);
  });

  it("REQ-11433: el plan de regreso está escrito y no declara las columnas en Prisma", () => {
    for (const c of Object.keys(NUEVAS)) expect(SQL).toContain(`DROP COLUMN "${c}"`);
    const prisma = readFileSync("prisma/schema.prisma", "utf8");
    for (const c of Object.keys(NUEVAS)) expect(prisma).not.toMatch(new RegExp(`\\b${c}\\b`));
  });
});
