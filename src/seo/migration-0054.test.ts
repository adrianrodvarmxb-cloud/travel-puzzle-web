// REQ-11702: migración 0054, tabla "TourDescripcionLarga". npx vitest run src/seo/migration-0054.test.ts
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => Record<string, unknown>[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const SQL = readFileSync("migrations/0054_tour_descripcion_larga.sql", "utf8");

describe("REQ-11702: migración 0054", () => {
  it("REQ-11702: solo crea la tabla TourDescripcionLarga, es repetible y el número 0054 es único", () => {
    const d = new DatabaseSync(":memory:");
    d.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY); INSERT INTO "Tour" VALUES ('a');`);
    d.exec(SQL);
    d.exec(SQL);
    const tablas = d.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`).all().map((r) => r.name);
    expect(tablas).toEqual(["Tour", "TourDescripcionLarga"]);
    const code = SQL.replace(/--[^\n]*/g, "");
    expect(code).not.toMatch(/^\s*(UPDATE|DELETE|INSERT|DROP|ALTER)\b/im);
    expect(readdirSync("migrations").filter((f) => f.startsWith("0054_"))).toEqual(["0054_tour_descripcion_larga.sql"]);
  });

  it("REQ-11702: una fila por tour e idioma; volver a escribir actualiza la misma fila", () => {
    const d = new DatabaseSync(":memory:");
    d.exec(SQL);
    const guardar = `INSERT INTO "TourDescripcionLarga" ("tourId", "language", "text", "srcHash", "updatedAt") VALUES (?, ?, ?, ?, ?)
      ON CONFLICT ("tourId", "language") DO UPDATE SET "text" = excluded."text", "srcHash" = excluded."srcHash", "updatedAt" = excluded."updatedAt"`;
    d.prepare(guardar).run("a", "es", "", "h1", "2026-12-20");
    d.prepare(guardar).run("a", "es", "Texto", "h2", "2026-12-21");
    d.prepare(guardar).run("a", "en", "Text", "h2", "2026-12-21");
    expect(d.prepare(`SELECT "language", "text", "srcHash" FROM "TourDescripcionLarga" ORDER BY "language"`).all())
      .toEqual([{ language: "en", text: "Text", srcHash: "h2" }, { language: "es", text: "Texto", srcHash: "h2" }]);
  });
});
