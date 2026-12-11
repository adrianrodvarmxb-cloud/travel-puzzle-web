import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createServerCartRepo, type Db } from "./repository";
import { addLine, emptyServerCart, type PricedPiece } from "./lib/server-store";

type Sql = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Sql };
const SQL = readFileSync("migrations/0038_server_cart.sql", "utf8");

const A = "a".repeat(64);
const B = "b".repeat(64);
const piece: PricedPiece = { provider: "tangol", title: "Lago Escondido", quote: false, amount: 3000, currency: "ARS" };

function setup() {
  const sql = new DatabaseSync(":memory:");
  sql.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY)`);
  sql.exec(SQL);
  const db: Db = {
    all: async <T,>(s: string, ...p: unknown[]) => sql.prepare(s).all(...p) as T[],
    run: async (s: string, ...p: unknown[]) => { sql.prepare(s).run(...p); },
  };
  return { sql, db };
}

describe("REQ-11163 migración 0038 y repositorio del carrito en servidor", () => {
  it("REQ-11163: la migración crea ServerCart sin tocar otras tablas, exige huella de 64 y se puede volver a correr", () => {
    const { sql } = setup();
    expect(() => sql.prepare(`INSERT INTO "ServerCart" ("id","ownerHash","createdAt","updatedAt") VALUES ('c','corta','x','x')`).run()).toThrow();
    sql.prepare(`INSERT INTO "ServerCart" ("id","ownerHash","createdAt","updatedAt") VALUES ('c',?,'x','x')`).run(A);
    expect(() => sql.exec(SQL)).not.toThrow();
    expect((sql.prepare(`SELECT "lines" FROM "ServerCart"`).all()[0] as { lines: string }).lines).toBe("[]");
    expect((sql.prepare(`SELECT COUNT(*) AS n FROM "Tour"`).all()[0] as { n: number }).n).toBe(0);
  });

  it("REQ-11163: guarda y lee el carrito de su dueño con sus líneas y precio del servidor", async () => {
    const { db } = setup();
    const repo = createServerCartRepo(db);
    const cart = addLine(emptyServerCart("c1", A), { ref: "lago-escondido", date: "2027-01-10", adults: 2, children: 0, kind: "experiencia" }, piece, "2026-12-10T20:00:00Z");
    await repo.save(cart, "2026-12-10T20:00:00Z");
    expect(await repo.load("c1", A)).toEqual(cart);
  });

  it("REQ-11163: carrito ajeno o inexistente = null y otro dueño no pisa la fila", async () => {
    const { db } = setup();
    const repo = createServerCartRepo(db);
    const cart = addLine(emptyServerCart("c1", A), { ref: "lago-escondido", date: "2027-01-10", adults: 2, children: 0, kind: "experiencia" }, piece, "t");
    await repo.save(cart, "t");
    expect(await repo.load("c1", B)).toBeNull();
    expect(await repo.load("nada", A)).toBeNull();
    await repo.save(emptyServerCart("c1", B), "t2");
    expect((await repo.load("c1", A))?.lines).toHaveLength(1);
  });

  it("REQ-11163: una línea mala o de FREETOUR guardada se descarta al leer y se registra", async () => {
    const { sql, db } = setup();
    const ok = { ref: "x", date: "2027-01-10", adults: 1, children: 0, kind: "experiencia", provider: "tangol", title: "X", quote: false, amount: 10, currency: "USD", addedAt: "t" };
    sql.prepare(`INSERT INTO "ServerCart" ("id","ownerHash","lines","createdAt","updatedAt") VALUES ('c',?,?,'t','t')`)
      .run(A, JSON.stringify([ok, { ...ok, ref: "y", provider: "freetour" }, { ref: 1 }, ok]));
    const logs: string[] = [];
    const cart = await createServerCartRepo(db, (m) => logs.push(m)).load("c", A);
    expect(cart?.lines.map((l) => l.ref)).toEqual(["x"]);
    expect(logs[0]).toContain("3 línea(s)");
  });

  it("REQ-11163: no guarda con huella inválida", async () => {
    const { db } = setup();
    await expect(createServerCartRepo(db).save(emptyServerCart("c", "zz"), "t")).rejects.toThrow();
  });
});
