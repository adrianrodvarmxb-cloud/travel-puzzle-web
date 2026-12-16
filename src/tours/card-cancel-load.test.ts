/** REQ-11412 (reporte de D1 del 16-12-2026): «Cancelación gratis» del listado leía toda la tabla Tour en cada página. */
import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { loadFreeCancelIds } from "./card-cancel-load";

type Stmt = { run(...v: unknown[]): unknown; all(...v: unknown[]): unknown[] };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => { exec(s: string): void; prepare(s: string): Stmt } };

const ESQUEMA = `CREATE TABLE "Tour" ("id" TEXT NOT NULL PRIMARY KEY, "providerId" TEXT NOT NULL, "externalId" INTEGER NOT NULL,
  "availabilityRules" TEXT, "cancellationPolicy" TEXT);
CREATE UNIQUE INDEX "Tour_providerId_externalId_key" ON "Tour"("providerId", "externalId");`;

function db() {
  const d = new DatabaseSync(":memory:");
  d.exec(ESQUEMA);
  const ins = d.prepare(`INSERT INTO "Tour" VALUES (?, ?, ?, NULL, ?)`);
  for (let i = 0; i < 50; i++) ins.run(`t${i}`, i % 2 ? "tangol" : "freetour", i, i < 3 ? "Cancelación gratuita hasta 24 horas antes" : null);
  const sqls: string[] = [];
  const shim = {
    prepare(sql: string) {
      sqls.push(sql);
      return { bind: (...v: unknown[]) => ({ all: async () => ({ results: d.prepare(sql).all(...(v as string[])) as Record<string, unknown>[] }) }) };
    },
  };
  return { d, shim, sqls };
}

describe("loadFreeCancelIds", () => {
  it("REQ-11412: busca por id (llave primaria), no recorre por el índice de proveedor toda la tabla", async () => {
    const { d, shim, sqls } = db();
    const ids = Array.from({ length: 24 }, (_, i) => `t${i}`);
    await loadFreeCancelIds(shim, ids, { TANGOL_ENABLED: "true" });
    expect(sqls).toHaveLength(1);
    const plan = d.prepare(`EXPLAIN QUERY PLAN ${sqls[0]}`).all(...ids) as { detail: string }[];
    expect(plan.map((p) => p.detail).join(" | ")).toMatch(/sqlite_autoindex_Tour_1 \(id=\?\)/);
    expect(plan.map((p) => p.detail).join(" | ")).not.toMatch(/providerId/);
  });

  it("REQ-11412: el filtro de proveedores visibles se mantiene (REQ-11437)", async () => {
    const { shim, sqls } = db();
    await loadFreeCancelIds(shim, ["t0", "t1"], {});
    expect(sqls[0]).toContain(`+"Tour"."providerId" IN ('freetour')`);
  });
});
