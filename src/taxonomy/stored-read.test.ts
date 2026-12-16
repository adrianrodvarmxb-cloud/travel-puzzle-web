import { describe, expect, it } from "vitest";
import { DEFAULT_DICTIONARY as D, DEFAULT_MAPPINGS as M } from "./data/index";
import { DEFAULT_GATES } from "./lib/gates";
import { catalogClassifier, toCatalogClass, type CatalogTour } from "./lib/publish";
import { STORED_JOIN, storedFromRow, storedVersion, toStoredRow } from "./lib/stored";
import { REGLAS_FIRMA } from "./lib/reglas-firma";
import { storedReadVersion } from "./stored-read";
import { createDestinationsRepo, type D1Read } from "@/destinations/repository";

const V = storedVersion(D, M, DEFAULT_GATES, REGLAS_FIRMA);
const base: CatalogTour = { providerId: "freetour", categoryId: 12, price: 0, durationMinutes: 120, title: "Free tour por el casco antiguo", cities: ["Madrid"] };
const guardada = (formato: string, version = V, at = "2026-12-13T05:00:00+00:00") => ({ ...toStoredRow("t1", { ...toCatalogClass(base, D, M), formato: formato as never }, version, "h", at, "x") });

describe("REQ-11445: las páginas leen la clasificación guardada solo con «guardar,leer»", () => {
  it("REQ-11445: la versión de lectura solo existe con «guardar,leer» y es la del recálculo", () => {
    expect(storedReadVersion({ TAXONOMY_SYNC_ENABLED: "false" })).toBeUndefined();
    expect(storedReadVersion({ TAXONOMY_SYNC_ENABLED: "guardar" })).toBeUndefined();
    expect(storedReadVersion({ TAXONOMY_SYNC_ENABLED: "guardar,leer" })).toBe(V);
  });
  it("REQ-11445: con la versión, una fila vigente gana (aunque el título en memoria diera otra cosa)", () => {
    const c = catalogClassifier(D, M, DEFAULT_GATES, { storedVersion: V });
    expect(c({ ...base, stored: guardada("caminata"), updatedAt: "2026-12-13T05:00:00.000Z" }).formato).toBe("caminata");
  });
  it("REQ-11445: fila de otra versión, de otro Tour.updatedAt o ausente → memoria (como hoy)", () => {
    const c = catalogClassifier(D, M, DEFAULT_GATES, { storedVersion: V });
    expect(c({ ...base, stored: guardada("caminata", "vieja") }).formato).toBe("pieza-libre");
    expect(c({ ...base, stored: guardada("caminata"), updatedAt: "2026-12-14T00:00:00Z" }).formato).toBe("pieza-libre");
    expect(c({ ...base, stored: null }).formato).toBe("pieza-libre");
  });
  it("REQ-11445: sin la versión (bandera apagada) la fila guardada se ignora", () => {
    expect(catalogClassifier(D, M)({ ...base, stored: guardada("caminata") }).formato).toBe("pieza-libre");
  });
  it("REQ-11445: storedFromRow lee las columnas del JOIN y devuelve null si el tour no tiene fila", () => {
    expect(storedFromRow({})).toBeNull();
    expect(storedFromRow({ ecVersion: V, ecHash: "h", ecUpdatedAt: null, ecFormato: "tour", ecSeccion: "tours", ecGuia: 1, ecTemas: '["cultural"]', ecAtributos: "[]" }))
      .toMatchObject({ version: V, formato: "tour", guiaEnPersona: 1 });
  });
});

describe("REQ-11446: una sola clasificación por tour en todo el sitio (decisión del PO, 16-12-2026)", () => {
  it("REQ-11446: con «guardar,leer», /tours en cualquier idioma y destinos dan la misma clasificación guardada del tour", () => {
    const c = catalogClassifier(D, M, DEFAULT_GATES, { storedVersion: storedReadVersion({ TAXONOMY_SYNC_ENABLED: "guardar,leer" }) });
    const st = guardada("excursion-dia");
    const enEspanol = c({ ...base, title: "Excursión de un día - Rafting", stored: st });
    const enIngles = c({ ...base, title: "White Water Rafting", stored: st });
    const enDestinos = c({ ...base, title: "Excursión de un día - Rafting", cities: undefined, languages: undefined, stored: st });
    expect(new Set([enEspanol.formato, enIngles.formato, enDestinos.formato])).toEqual(new Set(["excursion-dia"]));
  });
});

describe("REQ-11445: el árbol de destinos trae la fila guardada solo con la lectura encendida", () => {
  const fakeDb = (sqls: string[], row: Record<string, unknown>): D1Read => ({
    prepare: (sql: string) => { sqls.push(sql); const r = { all: async () => ({ results: [row] }), first: async () => row }; return { ...r, bind: () => r }; },
  }) as unknown as D1Read;
  const row = { id: "t1", externalId: 1, slug: "x", cityId: 1, countryId: 1, title: "A", priceValue: 0, isActive: 1, updatedAt: "2026-12-13T05:00:00+00:00", ecVersion: V, ecHash: "h", ecFormato: "caminata", ecSeccion: "tours", ecGuia: 0, ecTemas: "[]", ecAtributos: "[]" };
  const opts = { cityName: () => "", tripImage: (k: string) => k, tripPrice: () => null };
  it("REQ-11445: apagada, la consulta es la de hoy (sin JOIN) y la fila no lleva `stored`", async () => {
    const sqls: string[] = [];
    const [t] = await createDestinationsRepo(fakeDb(sqls, row), opts).tours();
    expect(sqls[0]).not.toContain("ExperienceClass");
    expect(t).not.toHaveProperty("stored");
  });
  it("REQ-11445: encendida, la consulta hace LEFT JOIN a ExperienceClass y la fila trae su clasificación", async () => {
    const sqls: string[] = [];
    const [t] = await createDestinationsRepo(fakeDb(sqls, row), { ...opts, storedRead: true }).tours();
    expect(sqls[0]).toContain(STORED_JOIN("t"));
    expect(t.stored).toMatchObject({ formato: "caminata", version: V });
  });
});
