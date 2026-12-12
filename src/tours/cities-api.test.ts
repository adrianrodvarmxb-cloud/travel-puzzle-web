import { describe, it, expect } from "vitest";
import { loadCitiesFromApi, type CitiesApiDeps } from "./cities-api";
import { parseCitiesApiInput } from "./lib/cities-api";

const fila = (id: number, es: string, en: string) => ({ id, title: { es, en } as Record<string, string> });

function deps(over: Partial<CitiesApiDeps> = {}) {
  const llamadas: unknown[] = [];
  const memo = new Map<string, unknown>();
  const d: CitiesApiDeps = {
    knownCountryIds: async () => [10, 20],
    fetchCities: async (id) => { llamadas.push(id); return { data: [fila(1, "Ciudad de México", "Mexico City"), fila(2, "Cancún", "")] }; },
    cache: async (key, load) => { if (!memo.has(key)) memo.set(key, await load()); return memo.get(key) as never; },
    ...over,
  };
  return { d, llamadas };
}

describe("REQ-11285: ciudades de FREETOUR desde la acción pública, sin abuso de la cuenta", () => {
  it("REQ-11285: solo acepta un id de país entero y positivo (nada de rutas como «1/../booking/7»)", () => {
    for (const malo of ["1/../booking/7", "../tours", -1, 0, 1.5, NaN, Infinity, 1e7, null, undefined, {}, "10"])
      expect(parseCitiesApiInput(malo, "es")).toBeNull();
    expect(parseCitiesApiInput(10, "es")).toEqual({ countryId: 10, language: "es" });
  });
  it("REQ-11285: un idioma desconocido cae en inglés, como antes (title[en])", () => {
    expect(parseCitiesApiInput(10, "__proto__")).toEqual({ countryId: 10, language: "en" });
    expect(parseCitiesApiInput(10, 42)).toEqual({ countryId: 10, language: "en" });
  });
  it("REQ-11285: un país que no está en el catálogo no llega a FREETOUR", async () => {
    const { d, llamadas } = deps();
    expect(await loadCitiesFromApi(999, "es", d)).toEqual([]);
    expect(await loadCitiesFromApi("1/../booking/7" as never, "es", d)).toEqual([]);
    expect(llamadas).toEqual([]);
  });
  it("REQ-11285: el mismo país se pide una sola vez a FREETOUR aunque cambie el idioma (caché)", async () => {
    const { d, llamadas } = deps();
    expect(await loadCitiesFromApi(10, "es", d)).toEqual([{ id: 1, name: "Ciudad de México" }, { id: 2, name: "Cancún" }]);
    expect(await loadCitiesFromApi(10, "en", d)).toEqual([{ id: 1, name: "Mexico City" }, { id: 2, name: "" }]);
    await loadCitiesFromApi(10, "es", d);
    expect(llamadas).toEqual([10]);
  });
  it("REQ-11285: el nombre cae en inglés si falta el del idioma (mismo resultado que antes)", async () => {
    const { d } = deps({ fetchCities: async () => ({ data: [fila(3, "", "Oaxaca")] }) });
    expect(await loadCitiesFromApi(20, "es", d)).toEqual([{ id: 3, name: "Oaxaca" }]);
  });
});
