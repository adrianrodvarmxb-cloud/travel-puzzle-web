import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const SQL = readFileSync("migrations/0054_tarifa_aviso_concepto.sql", "utf8");
const T27 = readFileSync("migrations/0027_proveedores_mila.sql", "utf8");

/** TarifaAviso como queda tras la 0027, con un aviso de los que ya hay en producción. */
function dbAntes() {
  const d = new DatabaseSync(":memory:");
  d.exec(T27);
  d.prepare(`INSERT INTO "Proveedor" ("id","nombre","createdAt","updatedAt") VALUES ('exotic','Exotic Escapes','2026-11-01','2026-11-01')`).run();
  d.prepare(`INSERT INTO "TarifaAviso" ("id","numero","proveedorId","mensajeId","estado","createdAt","updatedAt") VALUES ('a1',1,'exotic','<m@x>','por_confirmar','2026-12-01','2026-12-01')`).run();
  return d;
}

describe("REQ-11695 migración 0054: el aviso de tarifa guarda viaje, opción y precios nombrados", () => {
  it("REQ-11695: agrega las 5 columnas en NULL; los avisos que ya existen quedan igual", () => {
    const d = dbAntes();
    d.exec(SQL);
    const fila = d.prepare(`SELECT "estado","tripId","optionId","conceptos","precios","pidioConcepto" FROM "TarifaAviso" WHERE "id"='a1'`).all()[0];
    expect(fila).toEqual({ estado: "por_confirmar", tripId: null, optionId: null, conceptos: null, precios: null, pidioConcepto: null });
    d.prepare(`UPDATE "TarifaAviso" SET "tripId"=?, "optionId"=? WHERE "id"='a1'`).run("t1", "o1");
    expect((d.prepare(`SELECT "tripId" FROM "TarifaAviso"`).all()[0] as { tripId: string }).tripId).toBe("t1");
  });
  it("REQ-11695: solo agrega columnas; no toca filas ni otras tablas", () => {
    const d = dbAntes();
    d.exec(SQL);
    expect((d.prepare(`SELECT COUNT(*) AS n FROM "TarifaAviso"`).all() as { n: number }[])[0].n).toBe(1);
    const code = SQL.replace(/--[^\n]*/g, "");
    expect(code).not.toMatch(/\b(UPDATE|DELETE|INSERT|DROP|CREATE)\b/i);
    expect(code.match(/ALTER TABLE "TarifaAviso" ADD COLUMN/g)).toHaveLength(5);
  });
});
