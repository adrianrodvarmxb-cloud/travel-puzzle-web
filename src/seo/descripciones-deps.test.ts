// REQ-11454 (reporte de D1 del 20-12-2026, run 50585884965): SQL_PENDIENTES se lee una vez cada 3 horas, no en cada corrida.
import { describe, expect, it, vi } from "vitest";
import { SQL_PENDIENTES } from "./lib/descripcion-propia";

const { db, memo } = vi.hoisted(() => {
  const memo = new Map<string, unknown>();
  const db = { calls: [] as string[], hechas: new Set<string>(), prepare(sql: string) {
    return { bind: (...v: unknown[]) => ({
      all: async () => {
        db.calls.push(sql);
        if (sql.includes("NOT EXISTS")) return { results: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }] };
        if (sql.includes('"tourId" IN')) return { results: (JSON.parse(String(v[0])) as string[]).filter((x) => db.hechas.has(String(x))).map((id) => ({ id })) };
        return { results: [] };
      },
      run: async () => ({}),
    }) };
  } };
  return { db, memo };
});
vi.mock("@/lib/prisma", () => ({ getD1: () => db }));
vi.mock("@/trips/deps", () => ({ translationDeps: async () => ({ ai: async () => "" }) }));
vi.mock("@/cache/edge", () => ({
  cacheKey: (p: string) => p,
  cached: async (k: string, _p: unknown, load: () => Promise<unknown>) => (memo.has(k) ? memo.get(k) : (memo.set(k, await load()), memo.get(k))),
}));

import { descripcionesDeps } from "./descripciones-deps";

describe("REQ-11454: pendientes del cron de descriptions propias con lote guardado", () => {
  it("REQ-11454: dos corridas leen SQL_PENDIENTES una vez y la segunda salta lo ya hecho", async () => {
    const d = await descripcionesDeps({});
    expect(await d.pendientes(3)).toEqual(["a", "b", "c"]);
    db.hechas = new Set(["a", "b", "c"]);
    expect(await d.pendientes(3)).toEqual(["d"]);
    expect(db.calls.filter((s) => s === SQL_PENDIENTES)).toHaveLength(1);
  });
});
