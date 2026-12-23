import { describe, expect, it } from "vitest";
import { DEFAULT_DICTIONARY as D, DEFAULT_MAPPINGS as M } from "../data/index";
import { DEFAULT_GATES } from "./gates";
import { catalogClassifier, toCatalogClass } from "./publish";
import {
  canonicalTour, fromStored, inputHash, needsWrite, planStorePass, sameClass, STORE_DONE, storedVersion, taxonomyStoreMode, toStoredRow, type PassInfo,
} from "./stored";

const row = { id: "t1", providerId: "freetour", categoryId: 12, priceValue: "0", durationMinutes: 120, titleEs: "Free tour por el casco antiguo", titleEn: "Old town free tour", cityTr: '{"es":"Madrid","en":"Madrid"}', guideLanguages: '["Spanish","en"]', updatedAt: "2026-12-13T05:00:00+00:00" };
const V = storedVersion(D, M, DEFAULT_GATES, "abc");

describe("REQ-10669: bandera sin variable nueva (valores de TAXONOMY_SYNC_ENABLED)", () => {
  it("REQ-11444 / REQ-10669: «false» y «true» no guardan ni leen; «guardar» solo guarda; «guardar,leer» guarda y lee; «leer» solo no lee", () => {
    expect(taxonomyStoreMode({ TAXONOMY_SYNC_ENABLED: "false" })).toEqual({ guardar: false, leer: false });
    expect(taxonomyStoreMode({ TAXONOMY_SYNC_ENABLED: "true" })).toEqual({ guardar: false, leer: false });
    expect(taxonomyStoreMode({})).toEqual({ guardar: false, leer: false });
    expect(taxonomyStoreMode({ TAXONOMY_SYNC_ENABLED: "guardar" })).toEqual({ guardar: true, leer: false });
    expect(taxonomyStoreMode({ TAXONOMY_SYNC_ENABLED: "guardar, leer" })).toEqual({ guardar: true, leer: true });
    expect(taxonomyStoreMode({ TAXONOMY_SYNC_ENABLED: "leer" })).toEqual({ guardar: false, leer: false });
  });
});

describe("REQ-10676: la versión cambia al publicar reglas nuevas", () => {
  it("REQ-11444 / REQ-10676: cambia con la firma del código, con los gates y con el diccionario; es estable si nada cambia", () => {
    expect(storedVersion(D, M, DEFAULT_GATES, "abc")).toBe(V);
    expect(storedVersion(D, M, DEFAULT_GATES, "abd")).not.toBe(V);
    expect(storedVersion(D, M, { ...DEFAULT_GATES, atributosExtra: true }, "abc")).not.toBe(V);
    expect(storedVersion({ ...D, version: `${D.version}-x` }, M, DEFAULT_GATES, "abc")).not.toBe(V);
  });
});

describe("REQ-10669: dato canónico, huella y fila guardada", () => {
  it("REQ-11444 / REQ-10669: el dato canónico une título en español e inglés, ciudad e idiomas normalizados", () => {
    expect(canonicalTour(row)).toEqual({ id: "t1", providerId: "freetour", categoryId: 12, price: 0, durationMinutes: 120, title: "Free tour por el casco antiguo | Old town free tour", cities: ["Madrid"], languages: ["en", "es"] });
    expect(canonicalTour({ ...row, titleEn: null, priceValue: null }).title).toBe("Free tour por el casco antiguo");
  });
  it("REQ-11444 / REQ-10669: la huella cambia si cambia el dato que clasifica y no si cambia otra cosa", () => {
    const h = inputHash(canonicalTour(row));
    expect(inputHash(canonicalTour({ ...row }))).toBe(h);
    expect(inputHash(canonicalTour({ ...row, priceValue: "10" }))).not.toBe(h);
    expect(inputHash(canonicalTour({ ...row, titleEs: "Otro" }))).not.toBe(h);
    expect(inputHash(canonicalTour({ ...row, updatedAt: "otra" }))).toBe(h);
  });
  it("REQ-11444 / REQ-10669: lo guardado es idéntico a lo calculado en memoria (mismo código, toCatalogClass)", () => {
    const canon = canonicalTour(row);
    const mem = catalogClassifier(D, M)(canon);
    const back = fromStored(toStoredRow("t1", toCatalogClass(canon, D, M), V, inputHash(canon), row.updatedAt, "x"), V);
    expect(back).not.toBeNull();
    expect(sameClass(back!, mem)).toBe(true);
    expect(back!.formato).toBe("pieza-libre");
  });
  it("REQ-11444 / REQ-10669: sólo se reescribe si falta la fila, cambió la versión o cambió el dato", () => {
    expect(needsWrite(null, V, "h")).toBe(true);
    expect(needsWrite({ version: V, inputHash: "h" }, V, "h")).toBe(false);
    expect(needsWrite({ version: "vieja", inputHash: "h" }, V, "h")).toBe(true);
    expect(needsWrite({ version: V, inputHash: "" }, V, "h")).toBe(true);
  });
});

describe("REQ-10676: la página usa lo guardado solo si está vigente; si no, calcula en memoria", () => {
  const c = toCatalogClass(canonicalTour(row), D, M);
  const st = toStoredRow("t1", c, V, "h", row.updatedAt, "x");
  it("REQ-11444 / REQ-10676: fila vigente sirve; versión vieja, invalidada, ausente o con otro Tour.updatedAt no sirve", () => {
    expect(fromStored(st, V, row.updatedAt)).not.toBeNull();
    expect(fromStored(st, V)).not.toBeNull();
    expect(fromStored({ ...st, version: "vieja" }, V)).toBeNull();
    expect(fromStored({ ...st, inputHash: "" }, V)).toBeNull();
    expect(fromStored(null, V)).toBeNull();
    expect(fromStored(st, V, "2026-12-14T00:00:00+00:00")).toBeNull();
  });
  it("REQ-11444 / REQ-10676: temas y atributos ilegibles no tumban la lectura", () => {
    expect(fromStored({ ...st, temas: "{roto", atributos: "null" }, V)).toMatchObject({ temas: [], atributos: [] });
  });
});

describe("REQ-10676: qué hace cada minuto el recálculo guardado", () => {
  const p = (o: Partial<PassInfo> = {}): PassInfo => ({ id: "p", status: "done", startedAt: "2026-12-13T06:00:00Z", cursor: STORE_DONE, version: V, ...o });
  it("REQ-11444 / REQ-10676: sin pasada terminada, o con reglas nuevas, arranca; tras un sync nuevo, arranca; si no, descansa", () => {
    expect(planStorePass({ running: null, lastDone: null, lastSyncAt: null, version: V }).action).toBe("start");
    expect(planStorePass({ running: null, lastDone: p({ version: "vieja" }), lastSyncAt: null, version: V }).action).toBe("start");
    expect(planStorePass({ running: null, lastDone: p(), lastSyncAt: "2026-12-13T07:00:00Z", version: V }).action).toBe("start");
    expect(planStorePass({ running: null, lastDone: p(), lastSyncAt: "2026-12-13T05:00:00Z", version: V }).action).toBe("idle");
  });
  it("REQ-11444 / REQ-10676: una pasada en curso sigue por tandas, cierra al acabar y se reinicia si se publican reglas nuevas", () => {
    expect(planStorePass({ running: p({ status: "running", cursor: "x" }), lastDone: null, lastSyncAt: null, version: V }).action).toBe("tours");
    expect(planStorePass({ running: p({ status: "running" }), lastDone: null, lastSyncAt: null, version: V }).action).toBe("close");
    expect(planStorePass({ running: p({ status: "running", version: "vieja" }), lastDone: null, lastSyncAt: null, version: V }).action).toBe("start");
  });
});
