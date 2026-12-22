import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { DEFAULT_DICTIONARY as D, DEFAULT_MAPPINGS as M } from "./data/index";
import { createStoreRepo, type StoreD1 } from "./store-repository";
import { runStorePassStep } from "./store-pass";
import { catalogClassifier } from "./lib/publish";
import { canonicalTour, fromStored, sameClass, storedVersion } from "./lib/stored";
import { DEFAULT_GATES } from "./lib/gates";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const asD1 = (d: Db): StoreD1 => {
  const prep = (sql: string) => ({ bind: (...v: unknown[]) => ({ sql, v, all: async () => ({ results: d.prepare(sql).all(...v) as Record<string, unknown>[] }), run: async () => d.prepare(sql).run(...v) }) });
  return { prepare: prep, batch: async (stmts: unknown[]) => { for (const s of stmts as { sql: string; v: unknown[] }[]) d.prepare(s.sql).run(...s.v); } } as unknown as StoreD1;
};

function db() {
  const d = new DatabaseSync(":memory:");
  d.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY, "providerId" TEXT NOT NULL DEFAULT 'freetour', "categoryId" INTEGER, "priceValue" TEXT, "durationMinutes" INTEGER, "isActive" BOOLEAN, "guideLanguages" TEXT DEFAULT '[]', "cityId" INTEGER, "updatedAt" TEXT)`);
  d.exec(`CREATE TABLE "TourTranslation"("tourId" TEXT, "language" TEXT, "title" TEXT, "brief" TEXT)`);
  d.exec(`CREATE TABLE "City"("id" INTEGER PRIMARY KEY, "translations" TEXT)`);
  d.exec(readFileSync("migrations/0046_taxonomia_guardada.sql", "utf8"));
  d.prepare(`INSERT INTO "City" VALUES (1, '{"es":"Madrid","en":"Madrid"}')`).run();
  const tour = (id: string, cat: number, price: number, es: string, en: string, active = 1, minutes = 120, provider = "freetour") => {
    d.prepare(`INSERT INTO "Tour" VALUES (?,?,?,?,?,?,'["Spanish"]',1,'2026-12-13T05:00:00+00:00')`).run(id, provider, cat, String(price), minutes, active);
    d.prepare(`INSERT INTO "TourTranslation" VALUES (?,?,?,?)`).run(id, "es", es, "");
    d.prepare(`INSERT INTO "TourTranslation" VALUES (?,?,?,?)`).run(id, "en", en, "");
  };
  tour("a", 12, 0, "Free tour por el casco antiguo", "Old town free tour");
  tour("b", 12, 15, "Barrio gótico a pie", "Gothic quarter walk");
  tour("c", 5, 40, "Tapas y vino", "Tapas and wine");
  tour("d", 99, 10, "Algo nuevo", "Something new");
  tour("e", 4, 60, "Excursión a Toledo", "Day trip to Toledo", 1, 480);
  tour("z", 12, 0, "Inactivo", "Inactive", 0);
  return d;
}
const SYNC = "2026-12-13T05:00:00.000Z";
const deps = (d: Db, now: string, over: Partial<Parameters<typeof runStorePassStep>[0]> = {}) => {
  let n = 0;
  return { repo: createStoreRepo(asD1(d)), dict: D, mappings: M, lastSyncAt: SYNC, now: new Date(now), newId: () => `pass-${now}-${++n}`, batch: 2, firma: "f1", log: () => {}, ...over };
};
async function fullPass(d: Db, now: string, over: Partial<Parameters<typeof runStorePassStep>[0]> = {}) {
  const out = [];
  for (let i = 0; i < 12; i++) {
    const r = await runStorePassStep(deps(d, now, over));
    out.push(r);
    if (r.action === "close" || r.action === "idle") break;
  }
  return out;
}
const rows = (d: Db) => d.prepare(`SELECT * FROM "ExperienceClass" ORDER BY "experienceId"`).all() as Record<string, unknown>[];

describe("REQ-10669 / REQ-10676: recálculo de la clasificación guardada (migración 0046)", () => {
  it("REQ-11444 / REQ-10669: una pasada guarda UNA fila por tour activo, idéntica a la de memoria, y cierra sin diferencias", async () => {
    const d = db();
    const out = await fullPass(d, "2026-12-13T06:00:00Z");
    expect(out[0].action).toBe("start");
    expect(out.at(-1)).toMatchObject({ action: "close", mismatches: 0 });
    const r = rows(d);
    expect(r.map((x) => x.experienceId)).toEqual(["a", "b", "c", "d", "e"]);
    const V = storedVersion(D, M, DEFAULT_GATES, "f1");
    const mem = catalogClassifier(D, M);
    const tours = d.prepare(`SELECT t.*, es.title AS titleEs, en.title AS titleEn, c.translations AS cityTr FROM Tour t JOIN TourTranslation es ON es.tourId=t.id AND es.language='es' JOIN TourTranslation en ON en.tourId=t.id AND en.language='en' JOIN City c ON c.id=t.cityId WHERE t.isActive=1 ORDER BY t.id`).all() as never[];
    tours.forEach((t, i) => expect(sameClass(fromStored(r[i] as never, V)!, mem(canonicalTour(t)))).toBe(true));
    expect(r.find((x) => x.experienceId === "a")!.formato).toBe("pieza-libre");
  });
  it("REQ-11444 / REQ-10669 (INC-015): repetir pasadas nunca agrega filas: se sobrescriben y solo las que cambiaron", async () => {
    const d = db();
    await fullPass(d, "2026-12-13T06:00:00Z");
    // sync nuevo: cambia el precio de «b»
    d.prepare(`UPDATE "Tour" SET "priceValue"='0' WHERE "id"='b'`).run();
    const out = await fullPass(d, "2026-12-14T06:00:00Z", { lastSyncAt: "2026-12-14T05:00:00.000Z" });
    const escritas = out.filter((x) => x.action === "tours").reduce((s, x) => s + (x as { written: number }).written, 0);
    expect(escritas).toBe(1);
    expect(rows(d)).toHaveLength(5);
    const pase = d.prepare(`SELECT * FROM "ExperienceClassPass" WHERE "status"='done' ORDER BY "startedAt" DESC LIMIT 1`).all()[0] as Record<string, number>;
    expect(pase).toMatchObject({ written: 1, skipped: 4, mismatches: 0 });
  });
  it("REQ-11444 / REQ-10676: sin sync nuevo ni reglas nuevas descansa; al publicar reglas nuevas recalcula todo", async () => {
    const d = db();
    await fullPass(d, "2026-12-13T06:00:00Z");
    expect((await runStorePassStep(deps(d, "2026-12-13T07:00:00Z"))).action).toBe("idle");
    const out = await fullPass(d, "2026-12-13T08:00:00Z", { firma: "f2" });
    expect(out[0].action).toBe("start");
    expect(out.filter((x) => x.action === "tours").reduce((s, x) => s + (x as { written: number }).written, 0)).toBe(5);
    expect(new Set(rows(d).map((x) => x.version))).toEqual(new Set([storedVersion(D, M, DEFAULT_GATES, "f2")]));
  });
  it("REQ-11444 / REQ-10676 (G-D4): si lo guardado difiere de memoria, gana memoria: se registra y la fila se invalida", async () => {
    const d = db();
    await fullPass(d, "2026-12-13T06:00:00Z");
    d.prepare(`UPDATE "ExperienceClass" SET "formato"='circuito' WHERE "experienceId"='c'`).run();
    d.prepare(`DELETE FROM "ExperienceClassPass"`).run(); // fuerza una pasada nueva sin cambiar el dato
    const logs: string[] = [];
    const out = await fullPass(d, "2026-12-13T09:00:00Z", { log: (m) => logs.push(m) });
    expect(out.at(-1)).toMatchObject({ action: "close", mismatches: 1 });
    expect(logs[0]).toMatch(/1 de 5 difieren de memoria.*c/);
    expect(rows(d).find((x) => x.experienceId === "c")!.inputHash).toBe("");
    expect(fromStored(rows(d).find((x) => x.experienceId === "c") as never, storedVersion(D, M, DEFAULT_GATES, "f1"))).toBeNull();
  });
  it("REQ-11444 / REQ-10669: la migración 0046 solo crea tablas propias; no toca Tour, TourTranslation, Trip ni la 0017", () => {
    const code = readFileSync("migrations/0046_taxonomia_guardada.sql", "utf8").replace(/--[^\n]*/g, "");
    expect(code).not.toMatch(/\b(DROP|UPDATE|DELETE|INSERT|ALTER)\b/i);
    expect([...code.matchAll(/CREATE TABLE IF NOT EXISTS "([^"]+)"/g)].map((m) => m[1])).toEqual(["ExperienceClass", "ExperienceClassPass"]);
  });

  it("REQ-11454: cada tanda recorre la llave primaria desde el cursor, sin leer y ordenar todos los activos", async () => {
    const d = db();
    d.exec(`CREATE INDEX "Tour_isActive_idx" ON "Tour"("isActive")`);
    let sql = "";
    const repo = createStoreRepo({ prepare: (s: string) => { sql = s; return asD1(d).prepare(s); } } as unknown as StoreD1);
    expect((await repo.toursAfter("a", 2)).map((t) => t.id)).toEqual(["b", "c"]);
    const plan = (d.prepare(`EXPLAIN QUERY PLAN ${sql}`).all("a", 2) as { detail: string }[]).map((r) => r.detail).join(" | ");
    expect(plan).toMatch(/SEARCH t USING INDEX sqlite_autoindex_Tour_1 \(id>\?\)/);
    expect(plan).not.toMatch(/TEMP B-TREE/);
  });
});
