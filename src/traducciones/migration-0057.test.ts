// REQ-11704: migración 0057, tabla "TourPracticaTraduccion". npx vitest run src/traducciones/migration-0057.test.ts
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => Record<string, unknown>[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const SQL = readFileSync("migrations/0057_tour_practica_traduccion.sql", "utf8");

describe("REQ-11704: migración 0057", () => {
  it("REQ-11704: solo crea la tabla TourPracticaTraduccion, es repetible y el número 0057 es único", () => {
    const d = new DatabaseSync(":memory:");
    d.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY);`);
    d.exec(SQL);
    d.exec(SQL);
    expect(d.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`).all().map((r) => r.name)).toEqual(["Tour", "TourPracticaTraduccion"]);
    expect(SQL.replace(/--[^\n]*/g, "")).not.toMatch(/^\s*(UPDATE|DELETE|INSERT|DROP|ALTER)\b/im);
    expect(readdirSync("migrations").filter((f) => f.startsWith("0057_"))).toEqual(["0057_tour_practica_traduccion.sql"]);
  });

  it("REQ-11704: una fila por tour e idioma; volver a escribir actualiza la misma fila", () => {
    const d = new DatabaseSync(":memory:");
    d.exec(SQL);
    const g = `INSERT INTO "TourPracticaTraduccion" ("tourId", "language", "includes", "excludes", "meetingPoint", "providerNotes", "srcHash", "updatedAt")
      VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT ("tourId", "language") DO UPDATE SET "includes" = excluded."includes", "srcHash" = excluded."srcHash"`;
    d.prepare(g).run("a", "en", '["A"]', "[]", null, null, "h1", "2026-12-20");
    d.prepare(g).run("a", "en", '["B"]', "[]", null, null, "h2", "2026-12-21");
    expect(d.prepare(`SELECT "includes", "srcHash" FROM "TourPracticaTraduccion"`).all()).toEqual([{ includes: '["B"]', srcHash: "h2" }]);
  });
});
