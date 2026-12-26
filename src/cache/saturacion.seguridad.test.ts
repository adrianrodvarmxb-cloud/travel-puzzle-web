import { describe, it, expect } from "vitest";
import { cacheKey, createSharedCache, L1_DEFAULT } from "./lib/shared-cache";
import { cleanPagination, cleanTourFilters, cleanTourId, cleanLang } from "@/tours/lib/fetch-args";

describe("REQ-12264: caché y saturación", () => {
  it("REQ-12264: un valor o nombre con «&» no produce la llave de otra consulta", () => {
    expect(cacheKey("tour", { tourId: "", language: "es&tourId=abc" })).not.toBe(cacheKey("tour", { tourId: "abc", language: "es" }));
    expect(cacheKey("tours", { "a=1&b": 2 })).not.toBe(cacheKey("tours", { a: 1, b: 2 }));
  });
  it("REQ-12264: solo pasan campos conocidos, con su tipo y tope", () => {
    const f = cleanTourFilters({ language: "xx", privateOnly: "false", countryId: "1", groups: ["barcos", "nada"], formatos: new Array(9999).fill("x"), extra: 1 });
    expect(f).toEqual({ language: "en", groups: ["barcos"], formatos: [], temas: [], atributos: [] });
    const p = cleanPagination({ searchValue: "a ".repeat(5000), limit: 1e9, page: -1, sortBy: "x" });
    expect(p.searchValue!.length).toBeLessThanOrEqual(80);
    expect(p).toMatchObject({ limit: 100, page: 1 });
    expect(p.sortBy).toBeUndefined();
    expect(cleanTourId("")).toBeNull();
    expect(cleanLang("es&x", "es")).toBe("es");
  });
  it("REQ-12264: una familia sin tope propio no crece sin límite en memoria", async () => {
    const evicted: string[] = [];
    const c = createSharedCache({ l2: { get: async () => null, put: async () => {} }, onError: (w, k) => { if (w === "l1-evicted") evicted.push(String(k)); } });
    for (let i = 0; i <= L1_DEFAULT; i++) await c.get(cacheKey("tour", { i }), { ttlSec: 60, staleSec: 0 }, async () => i);
    expect(evicted).toEqual([cacheKey("tour", { i: 0 })]);
  });
});
