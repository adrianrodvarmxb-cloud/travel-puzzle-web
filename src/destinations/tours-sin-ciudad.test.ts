/** REQ-11454: el árbol de destinos ya no une City en cada tour (37,929 → 28,208 filas por armado, medido en producción). */
import { describe, expect, it } from "vitest";
import { createDestinationsRepo, type D1Read } from "./repository";
import { destinationTree } from "./lib/catalog";
import { baseConMigraciones, planDe } from "@/lib/d1/prisma-en-memoria";
import { fx, tour } from "./fixtures/destinos";

describe("REQ-11454: tours() del árbol de destinos sin JOIN de City", () => {
  it("REQ-11454: la consulta de tours no une City (el árbol ya trae las ciudades con slug)", async () => {
    const sqls: string[] = [];
    const db = { prepare: (sql: string) => { sqls.push(sql); return { bind: () => ({ all: async () => ({ results: [] }) }) }; } } as unknown as D1Read;
    await createDestinationsRepo(db, { cityName: () => "", tripImage: (k) => k, tripPrice: () => null }).tours();
    expect(sqls).toHaveLength(1);
    expect(sqls[0]).not.toMatch(/JOIN "City"/);
    expect(sqls[0]).not.toMatch(/c\."slug"/);
  });

  it("REQ-11454: lee por páginas de 4,000 tours, sin perder ninguno, y cada página entra por la llave primaria", async () => {
    const calls: { sql: string; after: string }[] = [];
    const ids = Array.from({ length: 4001 }, (_, i) => String(i).padStart(5, "0"));
    const db = { prepare: (sql: string) => ({ bind: (after: string) => ({ all: async () => {
      calls.push({ sql, after });
      return { results: ids.filter((id) => id > after).slice(0, 4000).map((id) => ({ id, externalId: 1, cityId: 1, countryId: 1 })) };
    } }) }) } as unknown as D1Read;
    const rows = await createDestinationsRepo(db, { cityName: () => "", tripImage: (k) => k, tripPrice: () => null, storedRead: true }).tours();
    expect(rows.map((r) => r.id)).toEqual(ids);
    expect(calls.map((c) => c.after)).toEqual(["", "03999"]);
    const plan = planDe(baseConMigraciones(), { text: calls[0].sql, args: [""] });
    expect(plan[0]).toMatch(/SEARCH t USING INDEX sqlite_autoindex_Tour_1 \(id>\?\)/);
    expect(plan.join()).not.toMatch(/TEMP B-TREE|SCAN/);
  });

  it("REQ-11454: un tour de una ciudad sin página (fuera de cities) no cambia el árbol", () => {
    const now = new Date("2026-11-05T12:00:00Z");
    const base = [tour(10, 1), tour(11, 1), tour(20, 2)];
    const sin = destinationTree({ ...fx, tours: base, trips: [], now });
    const con = destinationTree({ ...fx, tours: [...base, tour(99, 999)], trips: [], now });
    expect(con).toEqual(sin);
  });
});
