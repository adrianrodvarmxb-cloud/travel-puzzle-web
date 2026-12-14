import { describe, it, expect } from "vitest";
import {
  createTangolSqlRepo,
  readExportRows,
  toExistingCities,
  toExistingCountries,
  toSyncState,
} from "./repository";
import { cityStatements } from "@/catalog/lib/sql";

const vacio = { countries: [], cities: [], state: null };
let n = 0;
const newId = () => `id${n++}`;

const fila = (externalId: number, providerId: string) => ({
  tour: {
    providerId, externalId, providerTitle: "Travel Puzzle", providerPhone: null, priceValue: 100, priceCurrency: "USD",
    duration: "3 Horas", durationMinutes: 180, titleImageURL: null, categoryId: 0, rating: null, reviewsNumber: 0,
    cityId: 10, countryId: 1, meetingPoint: {}, includes: [], POIs: null, images: [], videoURL: null,
    isActive: true as const, lastSeenAt: new Date("2026-11-12T18:00:00Z"),
    excludes: ["Propinas"], cancellationPolicy: "Sin cargo hasta 48 h antes.", availabilityRules: null, guideLanguages: ["es"],
    // REQ-10537 / REQ-10538: columnas de la 0032.
    endPoint: "Plaza de Mayo", whatToBring: "Agua", physicalRequirements: null, difficulty: "Baja", providerNotes: null,
    childAgeFrom: 3, childAgeTo: 11, infantAgeFrom: null, infantAgeTo: null,
    // REQ-10944: opciones con tarifa pública y traslado (TourOption, 0036).
    options: [{ code: "CT", description: "Con traslado", startTime: "08:00", currency: "USD", rackAdult: 52, transferIncluded: true, hoursBooking: 24, hoursCancelation: 48 }],
    // REQ-11432 / REQ-11435: columnas de la 0047.
    seasonMonths: [7, 8, 9], providerPopularity: 7, providerTypeDesc: "Excursiones", providerSubTypeDesc: "Clásicas",
  },
  translations: [{ language: "es" as const, title: `Tour ${externalId}`, brief: null, description: null, url: "/destinos/ar/buenos-aires" }],
});

describe("REQ-3464: el repositorio junta sentencias en vez de escribir", () => {
  it("REQ-3464: un repo recién creado no tiene ninguna sentencia (el ensayo no escribe nada)", async () => {
    const repo = createTangolSqlRepo(vacio, newId);
    expect(repo.statements()).toEqual([]);
    expect(repo.sql().trim()).toBe("");
    expect(await repo.getState()).toBeNull();
  });

  it("REQ-3461: un tour de Tangol y uno de Freetour con el MISMO número conviven en el SQL generado", async () => {
    const repo = createTangolSqlRepo(vacio, newId);
    await repo.upsertTours([fila(1234, "tangol")]);
    const sql = repo.sql();
    expect(sql).toContain('ON CONFLICT ("providerId", "externalId") DO UPDATE');
    expect(sql).toContain("'tangol'");
    expect(sql).toContain("1234");
    // La traducción busca su tour por (proveedor, número): nunca pisaría el tour 1234 de Freetour.
    expect(sql).toContain('(SELECT "id" FROM "Tour" WHERE "providerId" = \'tangol\' AND "externalId" = 1234)');
    expect(sql).not.toContain("'freetour'");
  });

  it("REQ-10514: después del UPSERT de Tour va el UPDATE de las columnas de la 0031 y guideLanguages, por tour", async () => {
    const repo = createTangolSqlRepo(vacio, newId);
    await repo.upsertTours([fila(1234, "tangol"), fila(5678, "tangol")]);
    const stmts = repo.statements();
    const upsert = stmts.findIndex((s) => s.sql.startsWith('INSERT INTO "Tour"'));
    const updates = stmts.filter((s) => s.sql.startsWith('UPDATE "Tour" SET "excludes"'));
    expect(upsert).toBeGreaterThanOrEqual(0);
    expect(updates).toHaveLength(2);
    expect(stmts.indexOf(updates[0])).toBeGreaterThan(upsert);
    // REQ-10537 / REQ-10538: el mismo UPDATE lleva las columnas de la 0032.
    expect(updates[0].params).toEqual(['["Propinas"]', "Sin cargo hasta 48 h antes.", null, '["es"]', "Plaza de Mayo", "Agua", null, "Baja", null, 3, 11, null, null, "tangol", 1234]);
    expect(updates[1].params[14]).toBe(5678);
    expect(repo.sql()).toContain(`"cancellationPolicy" = 'Sin cargo hasta 48 h antes.'`);
  });

  it("REQ-3463: el avance se guarda en la fila de SyncMetadata del proveedor, no en la de Freetour", async () => {
    const repo = createTangolSqlRepo(vacio, newId);
    await repo.saveState({ status: "in_progress", nextPage: 11, totalPages: 184, runStartedAt: new Date("2026-11-12T09:00:00Z"), lastSyncAt: new Date("2026-11-12T09:05:00Z") });
    const sql = repo.sql();
    expect(sql).toContain('INSERT INTO "SyncMetadata"');
    expect(sql).toContain("'tangol'");
    expect(sql).toContain('ON CONFLICT ("provider") DO UPDATE');
    expect(sql).not.toContain("'freetour'");
  });

  it("REQ-3463: una ciudad nueva se da de alta con su slug y nunca reescribe una que ya existe (REQ-130)", async () => {
    const repo = createTangolSqlRepo(vacio, newId);
    await repo.upsertCities([{ id: 9_000_001, countryId: 1, name: "El Calafate", slug: "el-calafate", geonameid: null, idSource: "rango" }]);
    const sql = repo.sql();
    expect(sql).toContain('INSERT INTO "City"');
    expect(sql).toContain('ON CONFLICT ("id") DO NOTHING');
    expect(sql).toContain("'el-calafate'");
    // El nombre va en los 6 idiomas del sitio.
    expect(sql).toContain('"es":"El Calafate"');
    expect(sql).toContain('"en":"El Calafate"');
  });

  it("REQ-3463: el alta de ciudades no actualiza nada de una ciudad existente", () => {
    const [st] = cityStatements([{ id: 5, countryId: 1, translations: { es: "x" }, slug: null, geonameid: 123 }]);
    expect(st.sql).toContain('ON CONFLICT ("id") DO NOTHING');
    expect(st.sql).not.toMatch(/DO UPDATE/);
    expect(st.params).toEqual([5, 1, '{"es":"x"}', null, 123]);
  });

  it("REQ-3462: el alta de países del proveedor escribe iso2 y no borra el guardado", async () => {
    const repo = createTangolSqlRepo(vacio, newId);
    await repo.upsertCountries([{ id: 9_000_001, code: "PY", iso2: "PY", translations: { es: "Paraguay", en: "Paraguay" } }]);
    const sql = repo.sql();
    expect(sql).toContain('INSERT INTO "Country"');
    expect(sql).toContain('"iso2" = COALESCE(excluded."iso2", "Country"."iso2")');
    expect(sql).toContain("'PY'");
  });
});

describe("REQ-3464: lectura del export de D1", () => {
  const wrangler = (results: unknown[]) => [{ results }];

  it("REQ-3464: acepta la salida de wrangler --json y también un arreglo suelto", () => {
    expect(readExportRows(wrangler([{ id: 1 }]))).toEqual([{ id: 1 }]);
    expect(readExportRows([{ id: 1 }])).toEqual([{ id: 1 }]);
    expect(readExportRows(null)).toEqual([]);
  });

  it("REQ-3464: los países llegan con su iso2 (y el vacío queda en null)", () => {
    expect(toExistingCountries([{ id: "1", code: "ES", iso2: "ES" }, { id: 2, code: "C2", iso2: "" }])).toEqual([
      { id: 1, code: "ES", iso2: "ES" },
      { id: 2, code: "C2", iso2: null },
    ]);
  });

  it("REQ-3464: las traducciones de una ciudad llegan como objeto, vengan como texto JSON o ya convertidas", () => {
    const [a, b] = toExistingCities([
      { id: "10", countryId: "1", iso2: "AR", slug: "buenos-aires", stateCode: null, geonameid: "3435910", translations: '{"es":"Buenos Aires"}' },
      { id: 11, countryId: 1, iso2: null, slug: null, stateCode: null, geonameid: null, translations: "no es json" },
    ]);
    expect(a).toEqual({ id: 10, countryId: 1, iso2: "AR", slug: "buenos-aires", stateCode: null, geonameid: 3435910, translations: { es: "Buenos Aires" } });
    expect(b.translations).toBeNull();
  });

  it("REQ-3464: sin fila de SyncMetadata el estado es null (la corrida arranca desde el primer destino)", () => {
    expect(toSyncState([])).toBeNull();
    expect(toSyncState([{ status: "in_progress", nextPage: "11", totalPages: "184", runStartedAt: "2026-11-12 09:00:00" }])).toEqual({
      status: "in_progress",
      nextPage: 11,
      totalPages: 184,
      runStartedAt: new Date("2026-11-12 09:00:00"),
    });
  });
});

describe("REQ-10944: TourOption (0036) solo con la tabla encendida", () => {
  it("REQ-10944: por omisión el SQL del sync no toca TourOption (la 0036 aún no está aplicada en producción)", async () => {
    const repo = createTangolSqlRepo(vacio, newId);
    await repo.upsertTours([fila(1234, "tangol")]);
    expect(repo.sql()).not.toContain("TourOption");
  });

  it("REQ-10944: con optionsTable, después del UPDATE de las columnas 0031/0032 van el DELETE y el INSERT de TourOption por (proveedor, número)", async () => {
    const repo = createTangolSqlRepo(vacio, newId, { optionsTable: true });
    await repo.upsertTours([fila(1234, "tangol")]);
    const stmts = repo.statements();
    const update = stmts.findIndex((s) => s.sql.startsWith('UPDATE "Tour" SET "excludes"'));
    const del = stmts.findIndex((s) => s.sql.startsWith('DELETE FROM "TourOption"'));
    const ins = stmts.findIndex((s) => s.sql.startsWith('INSERT INTO "TourOption"'));
    expect(update).toBeGreaterThanOrEqual(0);
    expect(del).toBeGreaterThan(update);
    expect(ins).toBeGreaterThan(del);
    expect(stmts[ins].params.slice(0, 9)).toEqual(["CT", "CT", "Con traslado", "08:00", "USD", 52, 1, 24, 48]);
    expect(stmts[ins].params.slice(-2)).toEqual(["tangol", 1234]);
    expect(repo.sql()).not.toMatch(/net|utilidad|comision/i);
  });
});

describe("REQ-11049: tours de Tangol vistos sin tarifa", () => {
  it("REQ-11049: marcarVistos solo actualiza lastSeenAt de esos tours de Tangol (ni contenido ni otros proveedores)", async () => {
    const repo = createTangolSqlRepo(vacio, newId);
    await repo.marcarVistos!([1234, 5678], new Date("2026-12-05T07:17:00Z"));
    const [s] = repo.statements();
    expect(s.sql).toMatch(/^UPDATE "Tour" SET "lastSeenAt" = \? WHERE "providerId" = \? AND "externalId" IN \(\?, \?\)$/);
    expect(s.params).toEqual(["2026-12-05T07:17:00.000+00:00", "tangol", 1234, 5678]);
  });
  it("REQ-11049: sin tours no genera sentencia", async () => {
    const repo = createTangolSqlRepo(vacio, newId);
    await repo.marcarVistos!([], new Date());
    expect(repo.statements()).toEqual([]);
  });
});

describe("REQ-11433: temporada, popularidad y categoría original (0047) solo si las columnas existen", () => {
  it("REQ-11433: por omisión el SQL del sync no nombra las columnas de la 0047", async () => {
    const repo = createTangolSqlRepo(vacio, newId);
    await repo.upsertTours([fila(1234, "tangol")]);
    expect(repo.sql()).not.toContain("seasonMonths");
    expect(repo.sql()).not.toContain("providerPopularity");
  });

  it("REQ-11432: con metaColumns va un UPDATE por (proveedor, número) con los meses en JSON, después del UPSERT", async () => {
    const repo = createTangolSqlRepo(vacio, newId, { metaColumns: true });
    await repo.upsertTours([fila(1234, "tangol")]);
    const stmts = repo.statements();
    const upsert = stmts.findIndex((s) => s.sql.startsWith('INSERT INTO "Tour"'));
    const meta = stmts.findIndex((s) => s.sql.startsWith('UPDATE "Tour" SET "seasonMonths"'));
    expect(meta).toBeGreaterThan(upsert);
    expect(stmts[meta].params).toEqual(["[7,8,9]", 7, "Excursiones", "Clásicas", "tangol", 1234]);
  });
});
