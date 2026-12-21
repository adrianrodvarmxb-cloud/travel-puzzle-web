// REQ-11701: migración 0059, autorización del viaje y cobro por pieza. npx vitest run src/cart/migration-0059.test.ts
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => Record<string, unknown>[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const SQL = readFileSync("migrations/0059_carrito_autorizacion.sql", "utf8");

describe("REQ-11701: migración 0059", () => {
  it("REQ-11701: solo crea las dos tablas nuevas, es repetible y el número 0059 es único", () => {
    const d = new DatabaseSync(":memory:");
    d.exec(SQL);
    d.exec(SQL);
    expect(d.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`).all().map((r) => r.name)).toEqual(["CarritoAutorizacion", "CarritoCargo"]);
    expect(SQL.replace(/--[^\n]*/g, "")).not.toMatch(/^\s*(UPDATE|DELETE|INSERT|DROP|ALTER)\b/im);
    expect(readdirSync("migrations").filter((f) => f.startsWith("0059_"))).toEqual(["0059_carrito_autorizacion.sql"]);
  });

  it("REQ-11701: condición 2, una sola fila de cargo por pieza de cada autorización", () => {
    const d = new DatabaseSync(":memory:");
    d.exec(SQL);
    const ins = `INSERT INTO "CarritoCargo" ("folio", "itemId", "montoMxn") VALUES (?, ?, ?)`;
    d.prepare(ins).run("TP-1", "a", 1000);
    expect(() => d.prepare(ins).run("TP-1", "a", 1000)).toThrow();
  });
});
