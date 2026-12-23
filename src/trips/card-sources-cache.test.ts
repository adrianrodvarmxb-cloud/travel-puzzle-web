import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { EDITADO } from "./lib/editado";
import { L1_LIMITS } from "@/cache/lib/l1-limits";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: () => unknown[] } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const { findFirst } = vi.hoisted(() => ({ findFirst: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ getPrisma: () => ({ trip: { findFirst } }) }));

const vis = { own: true, transport: false } as never;

describe("REQ-11454: los viajes se releen solo si alguno se editó", () => {
  beforeEach(() => { vi.useFakeTimers({ now: new Date("2026-12-23T10:00:00Z") }); vi.resetModules(); findFirst.mockReset(); });
  afterEach(() => { vi.useRealTimers(); });
  const min = (n: number) => vi.setSystemTime(Date.now() + n * 60_000);

  it("REQ-11454: sin ediciones, a los 6 min mira el sello y no relee; con una edición, sí; a la hora, siempre", async () => {
    const { tripCardSourcesMemo } = await import("./card-sources-cache");
    const load = vi.fn(async () => []);
    findFirst.mockResolvedValue({ updatedAt: new Date("2026-12-22T00:00:00Z") });
    await tripCardSourcesMemo(vis, load);
    min(6);
    await tripCardSourcesMemo(vis, load);
    expect(findFirst).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledTimes(1);
    findFirst.mockResolvedValue({ updatedAt: new Date("2026-12-23T10:05:00Z") });
    min(6);
    await tripCardSourcesMemo(vis, load);
    expect(load).toHaveBeenCalledTimes(2);
    expect(L1_LIMITS.tripCardSources).toBe(1); // la copia del sello anterior no se queda en memoria
    min(61);
    await tripCardSourcesMemo(vis, load);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("REQ-11454: con la migración 0060 el sello sale del índice, sin recorrer la tabla", () => {
    const db = new DatabaseSync(":memory:");
    db.exec('CREATE TABLE "Trip" ("id" TEXT PRIMARY KEY, "updatedAt" DATETIME NOT NULL)');
    db.exec(readFileSync("migrations/0060_trip_updated_idx.sql", "utf8"));
    const plan = db.prepare('EXPLAIN QUERY PLAN SELECT "updatedAt" FROM "Trip" ORDER BY "updatedAt" DESC LIMIT 1').all() as { detail: string }[];
    expect(plan.map((p) => p.detail).join()).toMatch(/USING COVERING INDEX Trip_updatedAt_idx/);
  });

  it("REQ-11454: el sello de un UPDATE a mano gana al que guarda Prisma (mismo formato de fecha)", () => {
    const db = new DatabaseSync(":memory:");
    db.exec(`CREATE TABLE "Trip" ("id" TEXT, "updatedAt" DATETIME); INSERT INTO "Trip" VALUES ('a','2026-12-10T20:32:49.495+00:00'), ('b','2026-12-01T00:00:00.000+00:00')`);
    db.exec(`UPDATE "Trip" SET ${EDITADO} WHERE "id"='b'`);
    const [r] = db.prepare('SELECT "id","updatedAt" AS "u" FROM "Trip" ORDER BY "updatedAt" DESC LIMIT 1').all() as { id: string; u: string }[];
    expect(r.id).toBe("b");
    expect(r.u).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  });
});
