// npx vitest run src/tangol/lib/meta-sql.test.ts
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { metaColumnsPresent, tangolMetaStatements, TOUR_META_COLUMNS_SQL, TANGOL_META_COLUMNS } from "./meta-sql";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };

const fila = { providerId: "tangol", externalId: 58, seasonMonths: [7, 8, 9], providerPopularity: 52, providerTypeDesc: "Excursiones", providerSubTypeDesc: "Aventura" };

function db(conMigracion: boolean) {
  const d = new DatabaseSync(":memory:");
  d.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY, "externalId" INTEGER NOT NULL, "providerId" TEXT NOT NULL, "includes" TEXT NOT NULL)`);
  d.prepare(`INSERT INTO "Tour" VALUES ('a', 58, 'tangol', '[]')`).run();
  d.prepare(`INSERT INTO "Tour" VALUES ('b', 58, 'freetour', '[]')`).run();
  if (conMigracion) d.exec(readFileSync("migrations/0047_tour_temporada_popularidad.sql", "utf8"));
  return d;
}

describe("REQ-11432 / REQ-11435: UPDATE de temporada, popularidad y categoría original (0047)", () => {
  it("REQ-11432: escribe las 4 columnas del tour por (proveedor, número) contra la 0047 real, sin tocar otro proveedor", () => {
    const d = db(true);
    for (const s of tangolMetaStatements([fila])) d.prepare(s.sql).run(...(s.params as never[]));
    expect(d.prepare(`SELECT "id", "seasonMonths", "providerPopularity", "providerTypeDesc", "providerSubTypeDesc" FROM "Tour" ORDER BY "id"`).all()).toEqual([
      { id: "a", seasonMonths: "[7,8,9]", providerPopularity: 52, providerTypeDesc: "Excursiones", providerSubTypeDesc: "Aventura" },
      { id: "b", seasonMonths: null, providerPopularity: null, providerTypeDesc: null, providerSubTypeDesc: null },
    ]);
  });

  it("REQ-11432: sin dato del proveedor escribe NULL (nada inventado)", () => {
    const [s] = tangolMetaStatements([{ ...fila, seasonMonths: [], providerPopularity: null, providerTypeDesc: null, providerSubTypeDesc: null }]);
    expect(s.params.slice(0, 4)).toEqual([null, null, null, null]);
  });

  it("REQ-11433: la consulta del export dice si están las columnas; sin la 0047, false (y el UPDATE fallaría)", () => {
    const sin = db(false);
    expect(metaColumnsPresent(sin.prepare(TOUR_META_COLUMNS_SQL).all() as Record<string, unknown>[])).toBe(false);
    expect(() => sin.prepare(tangolMetaStatements([fila])[0].sql)).toThrow(/no such column/);
    const con = db(true);
    expect(metaColumnsPresent(con.prepare(TOUR_META_COLUMNS_SQL).all() as Record<string, unknown>[])).toBe(true);
    expect(metaColumnsPresent([])).toBe(false);
    expect(metaColumnsPresent(TANGOL_META_COLUMNS.slice(0, 3).map((name) => ({ name })))).toBe(false);
  });

  it("REQ-11433: el workflow a mano exporta la misma consulta de columnas", () => {
    const wf = readFileSync(".github/workflows/tangol-sync.yml", "utf8");
    expect(wf).toContain("tmp/tangol-export/tour-columns.json");
    for (const c of TANGOL_META_COLUMNS) expect(wf).toContain(`'"'"'${c}'"'"'`);
  });
});
