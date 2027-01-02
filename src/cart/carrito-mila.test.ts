import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createServerCartRepo, type Db } from "./repository";
import { addLine, emptyServerCart, type PricedPiece } from "./lib/server-store";
import { carritoParaMila, codigoDelDueno } from "./carrito-mila";
import { codigoLectura } from "./lib/mila";

type Sql = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Sql };
const SQL = readFileSync("migrations/0038_server_cart.sql", "utf8");

const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const SECRET = "s".repeat(43);
const sha256 = async (t: string) => createHash("sha256").update(t).digest("hex");
const piece: PricedPiece = { provider: "tangol", title: "Lago Escondido", quote: false, amount: 3000, currency: "ARS" };
const quote: PricedPiece = { provider: "jordan", title: "Petra 2 días", quote: true, amount: null, currency: null };

async function setup(withLines = true) {
  const sql = new DatabaseSync(":memory:");
  sql.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY)`);
  sql.exec(SQL);
  const db: Db = {
    all: async <T,>(s: string, ...p: unknown[]) => sql.prepare(s).all(...p) as T[],
    run: async (s: string, ...p: unknown[]) => Number((sql.prepare(s).run(...p) as { changes: number | bigint }).changes),
  };
  const repo = createServerCartRepo(db);
  const hash = await sha256(SECRET);
  let cart = emptyServerCart(ID, hash);
  if (withLines) {
    cart = addLine(cart, { ref: "lago-escondido", date: "2027-01-16", adults: 2, children: 1, kind: "experiencia" }, piece, "2026-12-13T10:00:00Z");
    cart = addLine(cart, { ref: "petra-2-dias", date: "2027-01-18", adults: 2, children: 0, kind: "experiencia" }, quote, "2026-12-13T10:01:00Z");
  }
  await repo.save(cart, "2026-12-13T10:00:00Z");
  const before = JSON.stringify(sql.prepare(`SELECT * FROM "ServerCart"`).all());
  return { repo, hash, sql, before, deps: { enabled: true, repo, sha256 } };
}

describe("Mila lee el carrito (REQ-11430)", () => {
  it("REQ-11430: con el código de lectura Mila ve piezas, días, personas, precio y total; sin proveedor", async () => {
    const { deps, hash } = await setup();
    const r = await carritoParaMila(deps, codigoLectura(ID, hash));
    expect(r.status).toBe(200);
    const body = r.body as { ok: boolean; piezas: Record<string, unknown>[]; total: string[]; porCotizar: number };
    expect(body.ok).toBe(true);
    expect(body.piezas).toEqual([
      { slug: "lago-escondido", fecha: "2027-01-16", dia: "sábado 16 de enero de 2027", titulo: "Lago Escondido", personas: "2 adultos · 1 menor", precio: "ARS 3,000", porCotizar: false },
      { slug: "petra-2-dias", fecha: "2027-01-18", dia: "lunes 18 de enero de 2027", titulo: "Petra 2 días", personas: "2 adultos", precio: null, porCotizar: true },
    ]);
    expect(body.total).toEqual(["ARS 3,000"]);
    expect(body.porCotizar).toBe(1);
    expect(JSON.stringify(body)).not.toMatch(/tangol|jordan|ownerHash/);
  });

  it("REQ-11430: solo lectura: la base queda igual después de leer", async () => {
    const { deps, hash, sql, before } = await setup();
    await carritoParaMila(deps, codigoLectura(ID, hash));
    expect(JSON.stringify(sql.prepare(`SELECT * FROM "ServerCart"`).all())).toBe(before);
  });

  it("REQ-11430: código ajeno, roto o de carrito vacío no da datos", async () => {
    const { deps } = await setup();
    const otro = codigoLectura(ID, "c".repeat(64));
    expect((await carritoParaMila(deps, otro)).body).toEqual({ ok: false, motivo: "vacio" });
    expect((await carritoParaMila(deps, "nada")).body).toEqual({ ok: false, motivo: "sin_codigo" });
    expect((await carritoParaMila(deps, null)).body).toEqual({ ok: false, motivo: "sin_codigo" });
    const vacio = await setup(false);
    expect((await carritoParaMila(vacio.deps, codigoLectura(ID, vacio.hash))).body).toEqual({ ok: false, motivo: "vacio" });
  });

  it("REQ-11430: apagada responde 404 y no lee la base", async () => {
    const { hash } = await setup();
    const repo = { loadForReader: async () => { throw new Error("no debe leer"); }, load: async () => { throw new Error("no debe leer"); } };
    expect((await carritoParaMila({ enabled: false, repo, sha256 }, codigoLectura(ID, hash))).status).toBe(404);
    expect(await codigoDelDueno({ enabled: false, repo, sha256 }, `${ID}.${SECRET}`)).toBeNull();
  });

  it("REQ-11430: el botón solo saca el código del dueño (cookie) y solo si su viaje tiene piezas", async () => {
    const { deps, hash } = await setup();
    expect(await codigoDelDueno(deps, `${ID}.${SECRET}`)).toBe(codigoLectura(ID, hash));
    expect(await codigoDelDueno(deps, `${ID}.${"x".repeat(43)}`)).toBeNull();
    expect(await codigoDelDueno(deps, null)).toBeNull();
    const vacio = await setup(false);
    expect(await codigoDelDueno(vacio.deps, `${ID}.${SECRET}`)).toBeNull();
  });
});

describe("REQ-11458: Mila lee los mismos pesos finales que el viajero", () => {
  it("REQ-11458: una pieza en USD sale en pesos finales con «Equivale a … USD»; total en pesos", async () => {
    const sql = new DatabaseSync(":memory:");
    sql.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY)`);
    sql.exec(SQL);
    const db: Db = {
      all: async <T,>(s: string, ...p: unknown[]) => sql.prepare(s).all(...p) as T[],
      run: async (s: string, ...p: unknown[]) => Number((sql.prepare(s).run(...p) as { changes: number | bigint }).changes),
    };
    const repo = createServerCartRepo(db);
    const hash = await sha256(SECRET);
    const usd: PricedPiece = { provider: "tangol", title: "Minitrekking", quote: false, amount: 435, currency: "USD" };
    await repo.save(addLine(emptyServerCart(ID, hash), { ref: "minitrekking", date: "2027-01-16", adults: 1, children: 0, kind: "experiencia" }, usd, "2026-12-13T10:00:00Z"), "2026-12-13T10:00:00Z");
    const r = await carritoParaMila({ enabled: true, repo, sha256, fx: async () => ({ USD: 18, EUR: 21, date: "2026-12-16" }) }, codigoLectura(ID, hash));
    const body = r.body as { piezas: { precio: string }[]; total: string[] };
    expect(body.piezas[0].precio).toMatch(/^MXN \$[\d,]+ · Equivale a \$435 USD$/);
    expect(body.total[0]).toMatch(/^MXN \$/);
  });
});

describe("Mila ve los tours que se pagan aparte (REQ-12538)", () => {
  it("REQ-12538: el tour que cobra su operador sale, marcado «se paga aparte», sin marca ni proveedor", async () => {
    const { deps, hash } = await setup(false);
    const evento: PricedPiece = { provider: "freetour", title: "Bodegas de Oporto", quote: false, amount: 40, currency: "EUR", evento: { id: 7, hora: "10:00", idioma: "Spanish", tour: "123" } };
    const cart = addLine((await deps.repo.load(ID, hash))!, { ref: "freetour-123", date: "2027-01-20", adults: 2, children: 0, kind: "experiencia" }, evento, "2027-01-01T10:00:00Z");
    await deps.repo.save(cart, "2027-01-01T10:00:00Z");
    const r = await carritoParaMila(deps, codigoLectura(ID, hash));
    const body = r.body as { ok: boolean; piezas: Record<string, unknown>[] };
    expect(body.ok).toBe(true);
    expect(body.piezas[0]).toMatchObject({ titulo: "Bodegas de Oporto", personas: "2 adultos · 10:00", pagoAparte: expect.stringContaining("Se paga aparte") });
    expect(JSON.stringify(body)).not.toMatch(/freetour/i);
    expect(await codigoDelDueno(deps, `${ID}.${SECRET}`)).toBe(codigoLectura(ID, hash));
  });
});
