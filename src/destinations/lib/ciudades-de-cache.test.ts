import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { citiesOfKeyParts, withCachedCitiesOf } from "./ciudades-de-cache";
import type { DestinationsRepo } from "../repository";

const fila = { id: 10, countryId: 1, translations: { es: "Ciudad de México" }, slug: "ciudad-de-mexico", iso2: "MX" };

function repo(calls: string[][]): DestinationsRepo {
  return {
    countries: async () => [], cities: async () => [], tours: async () => [], trips: async () => [],
    tourPlaceById: async () => null, tourPlaceBySlug: async () => null, countrySlugWithTours: async () => null,
    tripBySlug: async () => null, citiesOf: async (iso2) => { calls.push(iso2); return [fila]; },
  };
}

/** Caché de prueba en memoria: misma llave = una sola carga. */
function memo() {
  const keys: string[] = [];
  const store = new Map<string, unknown>();
  const cache = async <T>(key: string, load: () => Promise<T>): Promise<T> => {
    keys.push(key);
    if (!store.has(key)) store.set(key, await load());
    return store.get(key) as T;
  };
  return { keys, cache };
}

describe("REQ-11310: las ciudades de un viaje propio salen de la caché compartida, no de D1 en cada visita", () => {
  it("REQ-11310: la llave no depende del orden, mayúsculas ni repetidos", () => {
    expect(citiesOfKeyParts(["mx", " GB", "MX"])).toEqual({ v: "1", iso2: "GB,MX" });
    expect(citiesOfKeyParts(["GB", "MX"])).toEqual(citiesOfKeyParts(["mx", "gb"]));
  });

  it("REQ-11310: N visitas al mismo viaje = 1 consulta a D1", async () => {
    const calls: string[][] = [];
    const { keys, cache } = memo();
    const r = withCachedCitiesOf(repo(calls), cache);
    for (let i = 0; i < 50; i++) expect(await r.citiesOf(i % 2 ? ["MX"] : ["mx"])).toEqual([fila]);
    expect(calls).toEqual([["MX"]]);
    expect(new Set(keys).size).toBe(1);
    expect(keys[0]).toMatch(/^ciudadesDeViaje\?/); // familia propia: no comparte el tope de L1 de «destinos»
  });

  it("REQ-11310: sin países no consulta ni usa la caché", async () => {
    const calls: string[][] = [];
    const { keys, cache } = memo();
    expect(await withCachedCitiesOf(repo(calls), cache).citiesOf([])).toEqual([]);
    expect(calls).toEqual([]);
    expect(keys).toEqual([]);
  });

  it("REQ-11310: un fallo de D1 sube igual (lo decide REQ-3540 como FalloDeBase)", async () => {
    const base = repo([]);
    const r = withCachedCitiesOf({ ...base, citiesOf: async () => { throw new Error("D1 caída"); } }, memo().cache);
    await expect(r.citiesOf(["MX"])).rejects.toThrow("D1 caída");
  });

  it("REQ-11310: el resto del repositorio no cambia", async () => {
    const base = repo([]);
    const r = withCachedCitiesOf(base, memo().cache);
    expect(r.tripBySlug).toBe(base.tripBySlug);
    expect(r.tourPlaceBySlug).toBe(base.tourPlaceBySlug);
  });

  it("REQ-11310: el middleware de destinos usa el repositorio con la caché", () => {
    const src = readFileSync("src/destinations/middleware.ts", "utf8");
    expect(src).toMatch(/withCachedCitiesOf\(destinationsRepo\(db\)/);
  });
});
