import { describe, it, expect, beforeEach, vi } from "vitest";
import { createRequire } from "node:module";
import { createCityIndexRepo, createGuardedRepo } from "./guarded-repository";
import { TANGOL_PROVIDER_ID } from "@/tangol/lib/tour-rows";

// REQ-11184: el sync blindado de Freetour solo lee filas de Freetour. El número de tour (externalId) se repite entre
// proveedores: el 10-12-2026 había 92 números de Freetour que también usa Tangol en producción.
// Base SQLite real en memoria (no un mock): las consultas del repositorio corren tal cual.

// Mismo patrón que migration-0026.test.ts: @types/node 20 no declara "node:sqlite".
interface Stmt { run(...v: unknown[]): unknown; all(...v: unknown[]): unknown[] }
interface DatabaseSync { exec(sql: string): void; prepare(sql: string): Stmt }
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => DatabaseSync };

/** Otros proveedores que pueden vivir en "Tour": los de hoy y uno futuro cualquiera. */
const OTROS = [TANGOL_PROVIDER_ID, "extime", "proveedor-futuro"];

function d1(db: DatabaseSync) {
  return {
    prepare: (sql: string) => ({
      bind: (...v: unknown[]) => ({
        sql,
        params: v,
        all: async () => ({ results: db.prepare(sql).all(...(v as never[])) as Record<string, unknown>[] }),
      }),
    }),
    batch: vi.fn(async () => []),
  };
}

function base() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE "Tour" ("id" TEXT PRIMARY KEY, "providerId" TEXT NOT NULL DEFAULT 'freetour', "externalId" INTEGER NOT NULL,
      "contentHash" TEXT, "rating" REAL, "reviewsNumber" INTEGER DEFAULT 0, "syncStatus" TEXT DEFAULT 'active',
      "missingRuns" INTEGER DEFAULT 0, "isActive" INTEGER DEFAULT 1, "slug" TEXT, UNIQUE ("providerId", "externalId"));
    CREATE TABLE "TourTranslation" ("id" TEXT PRIMARY KEY, "tourId" TEXT, "language" TEXT, "title" TEXT, "brief" TEXT, "description" TEXT, "url" TEXT);
    CREATE TABLE "TourStage" ("runId" TEXT, "externalId" INTEGER, "hash" TEXT, "kind" TEXT, "payload" TEXT, "previous" TEXT, "createdAt" TEXT);
  `);
  const ins = db.prepare('INSERT INTO "Tour" ("id","providerId","externalId","contentHash","syncStatus","missingRuns","isActive") VALUES (?,?,?,?,?,?,?)');
  // Freetour 16 y 17; cada otro proveedor repite el 16 y tiene uno propio que Freetour no conoce.
  ins.run("ft-16", "freetour", 16, "hash-ft-16", "active", 0, 1);
  ins.run("ft-17", "freetour", 17, "hash-ft-17", "active", 0, 1);
  OTROS.forEach((p, i) => {
    ins.run(`${p}-16`, p, 16, `hash-${p}-16`, "missing", 2, 0);
    ins.run(`${p}-own`, p, 9000 + i, `hash-${p}-own`, "active", 0, 1);
  });
  db.prepare('INSERT INTO "TourTranslation" VALUES (?,?,?,?,?,?,?)').run("tr-ft-16", "ft-16", "es", "Free tour 16", null, null, null);
  for (const p of OTROS) db.prepare('INSERT INTO "TourTranslation" VALUES (?,?,?,?,?,?,?)').run(`tr-${p}-16`, `${p}-16`, "es", `Tour ${p} 16`, null, null, null);
  db.prepare('INSERT INTO "TourStage" ("runId","externalId","hash","kind") VALUES (?,?,?,?)').run("run-1", 16, "h", "same");
  return db;
}

describe("REQ-11184: el sync de Freetour no lee tours de otros proveedores", () => {
  let db: DatabaseSync;
  let count: ReturnType<typeof vi.fn>;
  let repo: ReturnType<typeof createGuardedRepo>;
  beforeEach(() => {
    db = base();
    count = vi.fn(async () => 2);
    repo = createGuardedRepo({ tour: { count } } as never, d1(db) as never);
  });

  it("REQ-11184: storedTours devuelve el hash de Freetour aunque otro proveedor repita el número", async () => {
    const m = await repo.storedTours([16, 17, ...OTROS.map((_, i) => 9000 + i)]);
    expect([...m.keys()].sort()).toEqual([16, 17]);
    expect(m.get(16)?.contentHash).toBe("hash-ft-16");
  });

  it("REQ-11184: presenceInputs solo trae tours de Freetour (los de otro proveedor no cuentan como faltantes)", async () => {
    const rows = await repo.presenceInputs("run-1");
    expect(rows.map((r) => r.externalId).sort()).toEqual([16, 17]);
    // El 16 es el de Freetour (activo, visto), no la fila de otro proveedor con el mismo número.
    expect(rows.find((r) => r.externalId === 16)).toEqual({ externalId: 16, syncStatus: "active", missingRuns: 0, isActive: true, seen: true });
  });

  it("REQ-11184: activeCount cuenta solo tours activos de Freetour", async () => {
    await repo.activeCount();
    expect(count).toHaveBeenCalledWith({ where: { isActive: true, providerId: "freetour" } });
  });

  it("REQ-11184: el respaldo antes de publicar es la fila de Freetour, para cada otro proveedor que repita el número", async () => {
    const batch = vi.fn(async () => []);
    const r = createGuardedRepo({ tour: { count } } as never, { ...d1(db), batch } as never);
    await r.publish({ runId: "run-1", startedAt: new Date(0), now: new Date(0), tours: [{ tour: { externalId: 16 } as never, translations: [], hash: "x" }], ratings: [], slugs: [], cursor: 16, finalize: null });
    const calls = batch.mock.calls as unknown as [{ sql: string; params: unknown[] }[]][];
    const stmts = calls.flatMap((c) => c[0]);
    const respaldo = stmts.filter((s) => s.sql.includes('UPDATE "TourStage" SET "previous"'));
    expect(respaldo).toHaveLength(1);
    const previo = JSON.parse(String(respaldo[0].params[0]));
    expect(previo.tour.providerId).toBe("freetour");
    expect(previo.tour.id).toBe("ft-16");
    expect(previo.translations.map((t: { title: string }) => t.title)).toEqual(["Free tour 16"]);
    for (const p of OTROS) expect(JSON.stringify(previo)).not.toContain(`${p}-16`);
  });
});

describe("REQ-11720: slug de ciudades nuevas en la base", () => {
  it("REQ-11720: lee las ciudades de los países con alguna sin slug y solo llena el vacío", async () => {
    const db = new DatabaseSync(":memory:");
    db.exec(`CREATE TABLE "City" ("id" INTEGER PRIMARY KEY, "countryId" INTEGER, "translations" TEXT, "slug" TEXT, "stateCode" TEXT);
      INSERT INTO "City" VALUES (1, 10, '{"es":"Hualien"}', 'hualien', NULL), (2, 10, '{"en":"Seattle","es":"Seattle"}', NULL, NULL), (3, 20, '{"es":"Roma"}', 'roma', NULL);`);
    const conn = { ...d1(db), batch: async (ss: { sql: string; params: unknown[] }[]) => ss.map((s) => db.prepare(s.sql).run(...s.params)) };
    const repo = createCityIndexRepo(conn as never, () => new Map());
    expect(await repo.citySlugInputs()).toEqual([
      { id: 1, countryId: 10, name: "Hualien", slug: "hualien", stateCode: null },
      { id: 2, countryId: 10, name: "Seattle", slug: null, stateCode: null },
    ]);
    await repo.saveCitySlugs([{ id: 2, slug: "seattle" }, { id: 1, slug: "otro" }]);
    expect(db.prepare('SELECT "slug" FROM "City" ORDER BY "id"').all().map((r) => (r as { slug: string }).slug)).toEqual(["hualien", "seattle", "roma"]);
  });
});

describe("REQ-11454: la limpieza del staging no recorre toda la tabla", () => {
  it("REQ-11454: borra solo las corridas más viejas que las conservadas, buscando por runId", async () => {
    const db = new DatabaseSync(":memory:");
    db.exec(`
      CREATE TABLE "SyncRun" ("id" TEXT PRIMARY KEY, "provider" TEXT, "startedAt" TEXT);
      CREATE INDEX "SyncRun_provider_startedAt_idx" ON "SyncRun"("provider","startedAt");
      CREATE TABLE "TourStage" ("runId" TEXT, "externalId" INTEGER, PRIMARY KEY ("runId","externalId"));
    `);
    for (const n of [1, 2, 3, 4]) {
      db.prepare('INSERT INTO "SyncRun" VALUES (?,?,?)').run(`run-${n}`, "freetour", `2026-12-0${n}`);
      db.prepare('INSERT INTO "TourStage" VALUES (?,?)').run(`run-${n}`, 16);
    }
    const sqls: string[] = [];
    const base = d1(db);
    const repo = createGuardedRepo({} as never, {
      prepare: (sql: string) => { sqls.push(sql); return base.prepare(sql); },
      batch: async (stmts: { sql: string; params: unknown[] }[]) => stmts.map((s) => db.prepare(s.sql).run(...s.params)),
    } as never);
    await repo.cleanupStages(2);
    const quedan = db.prepare('SELECT "runId" FROM "TourStage" ORDER BY "runId"').all().map((r) => (r as { runId: string }).runId);
    expect(quedan).toEqual(["run-3", "run-4"]);
    const plan = db.prepare(`EXPLAIN QUERY PLAN ${sqls.at(-1)}`).all("freetour", 2).map((r) => String((r as { detail: string }).detail));
    expect(plan.filter((d) => d.startsWith("SCAN"))).toEqual([]);
  });
});
