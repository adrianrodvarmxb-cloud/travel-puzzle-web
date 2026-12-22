import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { assertRealEmpty, searchTourIds, rebuildTourSearch, searchIndexIncomplete, type D1Batch } from "./fts-search";
import { rangeInsertSql, REBUILD_SQL } from "./lib/fts-query";
import { REPAIR_MINUTE, repairSearchIndex } from "./rebuild";
import { baseConMigraciones, planDe } from "@/lib/d1/prisma-en-memoria";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };

/** Adaptador de node:sqlite con la misma forma que D1 (prepare → bind → all/run). */
function asD1(d: Db): D1Batch {
  return { prepare: (sql) => ({ bind: (...v) => ({ all: async () => ({ results: d.prepare(sql).all(...v) as Record<string, unknown>[] }), run: async () => d.prepare(sql).run(...v) }) }),
    // como D1: todo el lote en una transacción
    batch: async (sts) => {
      d.exec("BEGIN");
      try { for (const s of sts as { run(): Promise<unknown> }[]) await s.run(); d.exec("COMMIT"); } catch (e) { d.exec("ROLLBACK"); throw e; }
    } };
}

function seed() {
  const d = new DatabaseSync(":memory:");
  d.exec(`CREATE TABLE "Country"(id INTEGER PRIMARY KEY, code TEXT, translations TEXT);
    CREATE TABLE "City"(id INTEGER PRIMARY KEY, countryId INTEGER, translations TEXT);
    CREATE TABLE "Tour"(id TEXT PRIMARY KEY, cityId INTEGER, countryId INTEGER, isActive BOOLEAN);
    CREATE TABLE "TourTranslation"(id TEXT, tourId TEXT, language TEXT, title TEXT, brief TEXT);`);
  d.exec(readFileSync("migrations/0011_busqueda_fts.sql", "utf8"));
  d.exec(`INSERT INTO Country VALUES (1,'PE','{"es":"Perú","en":"Peru"}'),(2,'FR','{"es":"Francia","en":"France"}');
    INSERT INTO City VALUES (10,1,'{"es":"Cusco","en":"Cuzco"}'),(20,2,'{"es":"París","en":"Paris"}');
    INSERT INTO Tour VALUES ('mp',10,1,1),('free',10,1,1),('par',20,2,1),('old',20,2,0);
    INSERT INTO TourTranslation VALUES ('1','mp','es','Excursión a Machu Picchu','Ciudadela inca'),('2','mp','en','Machu Picchu Day Trip','Inca citadel'),
      ('3','free','es','Free tour por Cusco','Centro histórico'),('4','par','es','Free tour por París','Torre Eiffel y Louvre'),
      ('5','old','es','Tour inactivo por París','No debe salir');`);
  return d;
}

describe("REQ-048 búsqueda FTS5 en D1", () => {
  it("REQ-048: la migración crea el índice y lo llena con los tours activos", async () => {
    const d = seed();
    await rebuildTourSearch(asD1(d));
    const n = d.prepare(`SELECT count(*) n FROM TourSearch`).all() as { n: number }[];
    expect(n[0].n).toBe(4); // sin el inactivo
  });
  it("REQ-048: encuentra sin acentos y por prefijo, y no devuelve inactivos", async () => {
    const d = seed(); await rebuildTourSearch(asD1(d)); const db = asD1(d);
    expect(await searchTourIds(db, "es", "excursion machu")).toEqual(["mp"]);
    expect(await searchTourIds(db, "es", "pari")).toEqual(["par"]);
    expect(await searchTourIds(db, "es", "machu paris")).toEqual([]);
  });
  it("REQ-048: busca nombres de lugar en cualquier idioma (Cuzco/Cusco)", async () => {
    const d = seed(); await rebuildTourSearch(asD1(d)); const db = asD1(d);
    expect((await searchTourIds(db, "es", "cuzco"))?.sort()).toEqual(["free", "mp"]);
  });
  it("REQ-048: texto en inglés en el sitio en español también encuentra el tour, una sola vez", async () => {
    const d = seed(); await rebuildTourSearch(asD1(d)); const db = asD1(d);
    expect(await searchTourIds(db, "es", "day trip")).toEqual(["mp"]);
  });
  it("REQ-048: sin palabras válidas no consulta y devuelve null (el catálogo sigue con su filtro normal)", async () => {
    expect(await searchTourIds(asD1(seed()), "es", " ¿? ")).toBeNull();
  });
});

describe("REQ-122 searchTourIds intenta exacta → prefijo", () => {
  it("REQ-122: si la consulta exacta trae resultados no se prueba el prefijo; si no, sí", async () => {
    const seen: unknown[] = [];
    const db = { prepare: () => ({ bind: (...v: unknown[]) => ({ all: async () => { seen.push(v[0]); return { results: v[0] === '"arte"' ? [] : [{ tourId: "t1" }] }; }, run: async () => null }) }) };
    expect(await searchTourIds(db, "es", "arte")).toEqual(["t1"]);
    expect(seen).toEqual(['"arte"', '"arte"*']);
    seen.length = 0;
    expect(await searchTourIds(db, "es", "tour", 10, "roma")).toEqual(["t1"]);
    expect(seen).toEqual(['"tour" AND place : "roma"']);
  });
});

describe("REQ-11722 el índice se rehace por tramos y nunca se queda vacío", () => {
  const ids = (d: Db) => (d.prepare(`SELECT rowid, tourId FROM TourSearch ORDER BY rowid`).all() as { rowid: number; tourId: string }[]).map((r) => `${r.rowid}:${r.tourId}`);
  it("REQ-11722: por tramos queda igual que de una vez, y borra lo que sobra", async () => {
    const d = seed();
    d.exec(`INSERT INTO TourSearch(rowid, tourId, language, title, brief, place) VALUES (99,'viejo','es','Fantasma','','')`);
    await rebuildTourSearch(asD1(d), { size: 2 });
    expect(ids(d)).toEqual(["1:mp", "2:mp", "3:free", "4:par"]);
    // mismo contenido que el llenado de una vez de la migración
    const all = () => d.prepare(`SELECT tourId, language, title, brief, place FROM TourSearch ORDER BY tourId, language`).all();
    const ranged = all();
    for (const sql of REBUILD_SQL) d.exec(sql);
    expect(all()).toEqual(ranged);
  });
  it("REQ-11722: si el INSERT falla, ese tramo conserva lo anterior y la búsqueda sigue encontrando", async () => {
    const d = seed(); await rebuildTourSearch(asD1(d));
    const db = asD1(d), prepare = db.prepare;
    db.prepare = (sql) => { if (/^INSERT/.test(sql)) return { bind: () => ({ all: async () => ({ results: [] }), run: async () => { throw new Error("D1_ERROR"); } }) }; return prepare(sql); };
    await expect(rebuildTourSearch(db)).rejects.toThrow("D1_ERROR");
    expect(await searchTourIds(asD1(d), "es", "paris")).toEqual(["par"]);
  });
  it("REQ-11722: detecta el índice vacío o a medias, y completo no", async () => {
    const d = seed(); d.exec(`DELETE FROM TourSearch`);
    expect(await searchIndexIncomplete(asD1(d))).toBe(true);
    const db = asD1(d), batch = db.batch; let n = 0;
    db.batch = async (s) => { if (++n === 2) throw new Error("corte"); return batch(s); };
    await expect(rebuildTourSearch(db, { size: 2 })).rejects.toThrow("corte"); // solo entró el último tramo
    expect(ids(d)).toEqual(["4:par"]);
    expect(await searchIndexIncomplete(asD1(d))).toBe(true);
    await rebuildTourSearch(asD1(d));
    expect(await searchIndexIncomplete(asD1(d))).toBe(false);
  });
  it("REQ-11722 REQ-11454: cada tramo entra por rowid, no por el índice de tours activos", () => {
    const d = baseConMigraciones();
    const [first] = planDe(d, { text: rangeInsertSql(true), args: [0, 1999, "{}", "{}", "{}"] });
    expect(first).toMatch(/SEARCH tr USING INTEGER PRIMARY KEY \(rowid>\? AND rowid<\?\)/);
  });
  it("REQ-11722: «sin resultados» solo se guarda en la caché si el índice está completo", async () => {
    const d = seed(); await rebuildTourSearch(asD1(d));
    expect(await assertRealEmpty(asD1(d), [])).toEqual([]);
    d.exec(`DELETE FROM TourSearch`);
    await expect(assertRealEmpty(asD1(d), [])).rejects.toThrow("índice de búsqueda");
    expect(await assertRealEmpty(asD1(d), ["mp"])).toEqual(["mp"]);
    expect(readFileSync("src/search/ranked.ts", "utf8")).toMatch(/return assertRealEmpty\(db, ids\)/);
  });
  it("REQ-11454: una palabra que sale en todo agrupa solo las 2,000 coincidencias más relevantes", async () => {
    const d = seed(); await rebuildTourSearch(asD1(d));
    // 7,000 tours que solo la traen en el resumen y uno que la trae en el título, el último en entrar
    d.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 7000)
      INSERT INTO TourSearch(tourId, language, title, brief, place) SELECT 'x' || i, 'es', 'Paseo largo por la ciudad vieja', 'un kayak entre muchas otras palabras del resumen', '' FROM n;
      INSERT INTO TourSearch(tourId, language, title, brief, place) VALUES ('mejor', 'es', 'Kayak', '', '')`);
    const ids = await searchTourIds(asD1(d), "es", "kayak", 10_000);
    expect(ids).toHaveLength(2000);
    expect(ids![0]).toBe("mejor");
  });
  it("REQ-11722: la revisión corre una vez por hora, rellena si falta y respeta el interruptor", async () => {
    const d = seed(); d.exec(`DELETE FROM TourSearch`);
    const env = { SEARCH_V2_ENABLED: "true" }, at = (m: number) => new Date(Date.UTC(2026, 11, 22, 3, m));
    expect(await repairSearchIndex(env, () => asD1(d), at(REPAIR_MINUTE + 1))).toBe("off");
    expect(await repairSearchIndex({}, () => asD1(d), at(REPAIR_MINUTE))).toBe("off");
    expect(await repairSearchIndex(env, () => asD1(d), at(REPAIR_MINUTE))).toBe("rebuilt");
    expect(await repairSearchIndex(env, () => asD1(d), at(REPAIR_MINUTE))).toBe("ok");
  });
});
