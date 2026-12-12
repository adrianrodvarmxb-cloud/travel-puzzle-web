import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const SQL = readFileSync("migrations/0042_proveedor_recordatorio.sql", "utf8");

/** Proveedor como queda tras la 0027 (lo mínimo que toca la migración). */
function dbAntes() {
  const d = new DatabaseSync(":memory:");
  d.exec(`CREATE TABLE "Proveedor"("id" TEXT PRIMARY KEY, "nombre" TEXT NOT NULL, "idioma" TEXT NOT NULL DEFAULT 'es', "correos" TEXT NOT NULL DEFAULT '[]')`);
  d.prepare(`INSERT INTO "Proveedor" ("id", "nombre") VALUES ('fantastica-china', 'Fantástica China')`).run();
  return d;
}

describe("REQ-11286 migración 0042: recordatorio con fecha por proveedor", () => {
  it("REQ-11286: agrega recordarEl (TEXT, NULL) y recordarMotivo (TEXT, ''); las filas que ya existen quedan sin recordatorio", () => {
    const d = dbAntes();
    d.exec(SQL);
    const fila = d.prepare(`SELECT "recordarEl", "recordarMotivo" FROM "Proveedor" WHERE "id" = 'fantastica-china'`).all()[0] as { recordarEl: string | null; recordarMotivo: string };
    expect(fila).toEqual({ recordarEl: null, recordarMotivo: "" });
    d.prepare(`UPDATE "Proveedor" SET "recordarEl" = ?, "recordarMotivo" = ? WHERE "id" = ?`).run("2026-12-15", "Si no contestan el correo del 10 dic", "fantastica-china");
    expect((d.prepare(`SELECT "recordarEl" FROM "Proveedor"`).all()[0] as { recordarEl: string }).recordarEl).toBe("2026-12-15");
  });

  it("REQ-11286: solo agrega dos columnas; no toca filas ni otras tablas", () => {
    const d = dbAntes();
    d.exec(SQL);
    expect((d.prepare(`SELECT COUNT(*) AS n FROM "Proveedor"`).all() as { n: number }[])[0].n).toBe(1);
    const code = SQL.replace(/--[^\n]*/g, "");
    expect(code).not.toMatch(/\b(UPDATE|DELETE|INSERT|DROP|CREATE)\b/i);
    expect(code.match(/ALTER TABLE/g)).toHaveLength(2);
  });
});
