import { describe, it, expect, vi } from "vitest";
import { runBigBusCatalogSync, type PlanStore } from "./catalog-sync";
import type { CatalogPlan } from "./lib/catalog";
import { productSchema } from "./lib/schemas";
import { sampleProduct } from "./lib/fixtures";
import type { RawArchive } from "@/ingest/raw-archive";

const map = { NYC: ["new york"], LON: ["london"] };
const now = new Date("2026-11-12T09:00:00Z");

function memStore(initial: CatalogPlan | null = null) {
  let plan = initial;
  const store: PlanStore & { saved: CatalogPlan[] } = {
    saved: [],
    load: async () => plan,
    save: async (p) => {
      plan = p;
      store.saved.push(p);
    },
  };
  return store;
}

function apiWith(raw: Record<string, unknown>[]) {
  const items = raw.map((r) => productSchema.parse(r));
  return { getProducts: vi.fn(async () => ({ items, discarded: 0, raw })) };
}

function memArchive() {
  const puts: string[] = [];
  const archive: RawArchive = {
    knownVersions: async () => new Map(),
    put: async (key) => {
      puts.push(key);
    },
    record: async () => {},
  };
  return { archive, puts };
}

describe("sincronización del catálogo de Big Bus por OCTO", () => {
  it("REQ-3415: con la bandera apagada no hace nada", async () => {
    const store = memStore();
    expect(await runBigBusCatalogSync({ api: null, store, cityRefs: ["NYC"], map, now, runId: "r" })).toEqual({ status: "disabled" });
    expect(store.saved).toEqual([]);
  });

  it("REQ-3415: guarda la copia exacta en el archivo privado y el plan para la ficha", async () => {
    const store = memStore();
    const { archive, puts } = memArchive();
    const r = await runBigBusCatalogSync({
      api: apiWith([{ ...sampleProduct(), internalName: "New York Discover" }]),
      store,
      archive,
      cityRefs: ["NYC", "LON"],
      map,
      now,
      runId: "r1",
    });
    expect(r).toMatchObject({ status: "ok", cities: 1, notResold: ["LON"], unmatched: 0, unpriced: 0 });
    expect(puts).toHaveLength(1);
    expect(puts[0]).toContain("bigbus-octo");
    expect(store.saved[0].cities[0].ref).toBe("NYC");
  });

  it("REQ-10763: con tripIdFor, la copia OCTO queda ligada al viaje de su ciudad en ProviderRecord (REQ-10761: es su original)", async () => {
    const rows: { externalId: string; experienceKind: string | null; experienceId: string | null; sourceRef: string | null; originalCategory: string | null; schemaOk: number }[] = [];
    const archive: RawArchive = { knownVersions: async () => new Map(), put: async () => {}, record: async (r) => { rows.push(...r); } };
    const r = await runBigBusCatalogSync({
      api: apiWith([{ ...sampleProduct(), id: "p-ny", internalName: "New York Discover" }, { ...sampleProduct(), id: "p-par", internalName: "Paris Discover" }]),
      store: memStore(), archive, tripIdFor: (ref) => `bbt-${ref.toLowerCase()}`, cityRefs: ["NYC", "LON"], map, now, runId: "r2",
    });
    expect(r).toMatchObject({ status: "ok", archive: { written: 2, failed: 0 } });
    expect(rows.map((x) => [x.externalId, x.experienceKind, x.experienceId, x.sourceRef, x.originalCategory, x.schemaOk])).toEqual([
      ["p-ny", "trip", "bbt-nyc", "NYC", "New York Discover", 1],
      ["p-par", null, null, null, "Paris Discover", 1],
    ]);
  });

  it("REQ-3415: si la API falla, no toca el plan anterior", async () => {
    const store = memStore();
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const api = { getProducts: vi.fn(async () => Promise.reject(new Error("timeout"))) };
    expect(await runBigBusCatalogSync({ api, store, cityRefs: ["NYC"], map, now, runId: "r" })).toEqual({ status: "error", message: "timeout" });
    expect(store.saved).toEqual([]);
    err.mockRestore();
  });

  it("REQ-3415: si la API trae vacío y antes había ciudades, se conserva el plan anterior", async () => {
    const prev: CatalogPlan = { generatedAt: "x", cities: [{ ref: "NYC", products: [], from: null }], notResold: [], unmatched: [], unpriced: [] };
    const store = memStore(prev);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = await runBigBusCatalogSync({ api: apiWith([]), store, cityRefs: ["NYC"], map, now, runId: "r" });
    expect(r.status).toBe("kept");
    expect(store.saved).toEqual([]);
    warn.mockRestore();
  });
});

describe("barrera de cordura de Big Bus (sitio-catalogo-multiproveedor §9)", () => {
  const prod = (id: string) => ({ productId: id, name: id, availabilityType: "OPENING_HOURS", currency: "USD", options: [] }) as never;
  const prevCon = (n: number): CatalogPlan => ({
    generatedAt: "x", cities: [{ ref: "NYC", products: Array.from({ length: n }, (_, i) => prod(`p${i}`)), from: null }], notResold: [], unmatched: [], unpriced: [],
  });

  it("REQ-11578: si la API trae más de 20 % menos productos que el plan anterior, conserva el plan anterior y no escribe", async () => {
    const store = memStore(prevCon(10));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = await runBigBusCatalogSync({ api: apiWith([{ ...sampleProduct(), internalName: "New York Discover" }]), store, cityRefs: ["NYC"], map, now, runId: "r" });
    expect(r.status).toBe("kept");
    expect(store.saved).toEqual([]);
    warn.mockRestore();
  });

  it("REQ-11578: una caída de 20 % o menos sí se guarda", async () => {
    const store = memStore(prevCon(1));
    const r = await runBigBusCatalogSync({ api: apiWith([{ ...sampleProduct(), internalName: "New York Discover" }]), store, cityRefs: ["NYC"], map, now, runId: "r" });
    expect(r.status).toBe("ok");
    expect(store.saved).toHaveLength(1);
  });
});

describe("REQ-11914: sin el catálogo anterior no se escribe", () => {
  it("REQ-11914: si falla la lectura del plan anterior, devuelve error y no guarda", async () => {
    const store = memStore();
    store.load = async () => { throw new Error("KV caído"); };
    const r = await runBigBusCatalogSync({ api: apiWith([]), store, cityRefs: ["NYC"], map, now, runId: "r" });
    expect(r).toEqual({ status: "error", message: "KV caído" });
    expect(store.saved).toEqual([]);
  });
});
