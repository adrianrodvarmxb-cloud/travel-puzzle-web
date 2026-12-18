/** REQ-11454: el árbol de destinos ya no une City en cada tour (37,929 → 28,208 filas por armado, medido en producción). */
import { describe, expect, it } from "vitest";
import { createDestinationsRepo, type D1Read } from "./repository";
import { destinationTree } from "./lib/catalog";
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

  it("REQ-11454: un tour de una ciudad sin página (fuera de cities) no cambia el árbol", () => {
    const now = new Date("2026-11-05T12:00:00Z");
    const base = [tour(10, 1), tour(11, 1), tour(20, 2)];
    const sin = destinationTree({ ...fx, tours: base, trips: [], now });
    const con = destinationTree({ ...fx, tours: [...base, tour(99, 999)], trips: [], now });
    expect(con).toEqual(sin);
  });
});
