import { describe, expect, it, vi } from "vitest";
import { formatDiagnosticoPartidos, formatPartidosReport, runPartidosStep, type PartidosApi, type PartidosRepo } from "./partidos-sync";
import { parsePartidos } from "./lib/partidos";

const partido = (Id: number, over: Record<string, unknown> = {}) => ({
  Id, Dia: 20, Mes: 12, Ano: 2026, Horario: "21:00", Ciudad: "Buenos Aires", Estadio: "Monumental", Competencia: "Liga",
  EquiLocal: "River Plate", EquiVisitante: "Racing", HorasCancelacion: 48, Activo: "S",
  ListDispo: [{ DispoId: Id * 10, Precio: 120, Moneda: "USD", Neto: 100, Comision: 20, Capacidad: 5, Activo: "S", Ubicacion: "Platea" }],
  ...over,
});

const cities = [{ id: 3435910, countryId: 10, iso2: "AR", slug: "buenos-aires", stateCode: null, geonameid: null, translations: { es: "Buenos Aires" } }];
const api = (body: unknown): PartidosApi => ({ getAvailableGamesAndTickets: vi.fn(async () => parsePartidos(body)) });
const repo = (): PartidosRepo & { upsertTours: ReturnType<typeof vi.fn> } => ({ existingCities: async () => cities, upsertTours: vi.fn(async () => {}) });
const now = new Date("2026-12-10T07:17:00Z");

describe("paso de partidos del sync de Tangol", () => {
  it("REQ-11172: en ensayo lee y cuenta, pero no escribe ni oculta", async () => {
    const r = repo();
    const rep = await runPartidosStep({ api: api([partido(1), partido(2, { Dia: 1 })]), repo: r, ciudadesConTangol: new Set([3435910]), now });
    expect(r.upsertTours).not.toHaveBeenCalled();
    expect(rep).toMatchObject({ ensayo: true, ocultarSql: null, conteo: { recibidos: 2, escritos: 1, pasado: 1 }, monedas: { USD: 1 } });
    expect(formatPartidosReport(rep)).toBe("Partidos (ensayo): recibidos 2, se escribirían 1; descartados: pasado 1; monedas: USD 1.");
  });

  it("REQ-11172: con escritura hace el UPSERT con la URL de la ciudad y oculta lo que no vino", async () => {
    const r = repo();
    const rep = await runPartidosStep({ api: api([partido(1)]), repo: r, ciudadesConTangol: new Set([3435910]), now, ensayo: false });
    const rows = r.upsertTours.mock.calls[0][0];
    expect(rows[0].tour).toMatchObject({ providerId: "tangol-partidos", externalId: 1, cityId: 3435910, priceValue: 120 });
    expect(rows[0].translations[0].url).toBe("/destinos/ar/buenos-aires");
    expect(rep.ocultarSql).toContain(`NOT IN (1)`);
  });

  it("REQ-11172: si Tangol falla o no manda partidos, no se escribe ni se oculta nada", async () => {
    const r = repo();
    const falla: PartidosApi = { getAvailableGamesAndTickets: async () => { throw new Error("Pasarela respondió 502"); } };
    const rep = await runPartidosStep({ api: falla, repo: r, ciudadesConTangol: new Set(), now, ensayo: false });
    expect(rep).toMatchObject({ error: "Pasarela respondió 502", ocultarSql: null });
    expect(formatPartidosReport(rep)).toContain("no se escribe ni se oculta nada");
    const vacio = await runPartidosStep({ api: api([]), repo: r, ciudadesConTangol: new Set(), now, ensayo: false });
    expect(vacio.ocultarSql).toBeNull();
    expect(r.upsertTours).not.toHaveBeenCalled();
  });

  it("REQ-3404: el reporte del workflow no lleva precios, neto ni comisión", async () => {
    const rep = await runPartidosStep({ api: api([partido(1)]), repo: repo(), ciudadesConTangol: new Set([3435910]), now });
    expect(JSON.stringify(rep)).not.toMatch(/Neto|Comision|"100"|: ?100\b/);
  });
});

describe("diagnóstico de entradas con datos reales", () => {
  it("REQ-11172: cuenta por qué no se ofrecen las entradas y qué campos trajo Tangol, sin precios, neto ni comisión", async () => {
    const body = [
      partido(1, { ListDispo: [] }),
      partido(2, { ListDispo: [{ DispoId: 21, Precio: 0, Moneda: "USD", Neto: 9, Comision: 1, Capacidad: null, Activo: "N" }, { DispoId: "x", Precio: 5 }] }),
    ];
    const rep = await runPartidosStep({ api: api(body), repo: repo(), ciudadesConTangol: new Set([3435910]), now });
    expect(rep.diagnostico).toMatchObject({ partidosSinEntradas: 1, entradas: 1, ofrecibles: 0, inactivas: 1, sinPrecio: 1, capacidadNula: 1, activo: { N: 1 } });
    expect(rep.revision).toMatchObject({ entradasCrudas: 2, entradasInvalidas: 1, camposInvalidos: { DispoId: 1 } });
    expect(rep.revision?.llavesEntrada).toEqual(["Activo", "Capacidad", "DispoId", "Moneda", "Precio"]);
    const linea = formatDiagnosticoPartidos(rep) ?? "";
    expect(linea).toContain("campos de entrada: Activo, Capacidad, DispoId, Moneda, Precio");
    expect(linea).not.toMatch(/Neto|Comision/);
  });
});

describe("entradas pedidas partido por partido", () => {
  it("REQ-11172: lo que la lista trae sin entradas se completa con GetWebPartidosDispo; un fallo no tumba el paso", async () => {
    const lista = parsePartidos([partido(1, { ListDispo: [] }), partido(2, { ListDispo: [] }), partido(3, { Ciudad: "Atlantis" })]);
    const dispo = vi.fn(async ({ partidoId }: { partidoId: number }) => {
      if (partidoId === 2) throw new Error("502");
      return parsePartidos([partido(partidoId)]).items[0].entradas;
    });
    const r = repo();
    const rep = await runPartidosStep({ api: { getAvailableGamesAndTickets: async () => lista, getWebPartidosDispo: dispo }, repo: r, ciudadesConTangol: new Set([3435910]), now, ensayo: false });
    expect(dispo).toHaveBeenCalledTimes(2);
    expect(rep.entradasAparte).toEqual({ pedidas: 2, fallidas: 1 });
    expect(rep.conteo).toMatchObject({ escritos: 1, "sin-entradas": 1, "sin-ciudad": 1 });
    expect(rep.ciudadesSinResolver).toEqual(["Atlantis"]);
    expect(formatDiagnosticoPartidos(rep)).toContain("entradas pedidas aparte: 2 (fallidas 1) · ciudades sin resolver: Atlantis");
  });
});

describe("ciudad del partido en código", () => {
  it("REQ-11172: «BUE» se resuelve con el destino del estadio (por EstId) y la ficha lleva la URL de la ciudad", async () => {
    const lista = parsePartidos([partido(7, { Ciudad: "BUE", EstId: 4 })]);
    const r = repo();
    const rep = await runPartidosStep({
      api: { getAvailableGamesAndTickets: async () => lista, getEstadios: async () => ({ invalidos: 1, items: [
        { EstId: 2, EstCodCiudad: "XYZ", EstDestino: "Atlantis", EstLocalidad: "Atlantis", EstPais: "Nada" },
        { EstId: 4, EstCodCiudad: "BUE", EstDestino: "Buenos Aires", EstLocalidad: "La Boca", EstPais: "Argentina" },
      ] }) },
      repo: r, ciudadesConTangol: new Set([3435910]), now, ensayo: false,
    });
    expect(rep.conteo).toMatchObject({ escritos: 1, "sin-ciudad": 0 });
    expect(r.upsertTours.mock.calls[0][0][0].translations[0].url).toBe("/destinos/ar/buenos-aires");
    expect(rep.estadios).toEqual({ recibidos: 2, invalidos: 1, fallo: false });
  });

  it("REQ-11172: sin estadios (o si fallan) se sigue con «Ciudad» y el resumen nombra lo que no se resolvió", async () => {
    const lista = parsePartidos([partido(8, { Ciudad: "BUE", EstId: 4 })]);
    const rep = await runPartidosStep({
      api: { getAvailableGamesAndTickets: async () => lista, getEstadios: async () => { throw new Error("502"); } },
      repo: repo(), ciudadesConTangol: new Set(), now,
    });
    expect(rep.conteo).toMatchObject({ "sin-ciudad": 1 });
    expect(rep.ciudadesSinResolver).toEqual(["BUE"]);
    expect(rep.estadios).toEqual({ recibidos: 0, invalidos: 0, fallo: true });
    expect(formatDiagnosticoPartidos(rep)).toContain("estadios: falló");
  });

  it("REQ-11172: si los estadios fallan, al escribir no se oculta nada (un partido en código no desaparece por un 502)", async () => {
    const lista = parsePartidos([partido(8, { Ciudad: "BUE", EstId: 4 }), partido(9)]);
    const r = repo();
    const rep = await runPartidosStep({
      api: { getAvailableGamesAndTickets: async () => lista, getEstadios: async () => { throw new Error("502"); } },
      repo: r, ciudadesConTangol: new Set([3435910]), now, ensayo: false,
    });
    expect(rep.conteo).toMatchObject({ escritos: 1, "sin-ciudad": 1 });
    expect(r.upsertTours).toHaveBeenCalledTimes(1);
    expect(rep.ocultarSql).toBeNull();
  });

  it("REQ-11172: con estadios incompletos, el partido «sin-ciudad» no se oculta (queda como estaba)", async () => {
    const lista = parsePartidos([partido(8, { Ciudad: "XYZ", EstId: 77 }), partido(9)]);
    const rep = await runPartidosStep({
      api: { getAvailableGamesAndTickets: async () => lista, getEstadios: async () => ({ items: [{ EstId: 4, EstCodCiudad: "BUE", EstDestino: "Buenos Aires", EstLocalidad: "La Boca", EstPais: "AR" }], invalidos: 0 }) },
      repo: repo(), ciudadesConTangol: new Set([3435910]), now, ensayo: false,
    });
    expect(rep.conteo).toMatchObject({ escritos: 1, "sin-ciudad": 1 });
    expect(rep.ocultarSql).toContain("NOT IN (8, 9)");
  });

  it("REQ-11172: una lista de estadios vacía o toda inválida cuenta como falla y tampoco oculta nada", async () => {
    const lista = parsePartidos([partido(8, { Ciudad: "BUE", EstId: 4 }), partido(9)]);
    const rep = await runPartidosStep({
      api: { getAvailableGamesAndTickets: async () => lista, getEstadios: async () => ({ items: [], invalidos: 3 }) },
      repo: repo(), ciudadesConTangol: new Set([3435910]), now, ensayo: false,
    });
    expect(rep.estadios).toEqual({ recibidos: 0, invalidos: 3, fallo: true });
    expect(rep.ocultarSql).toBeNull();
  });
});
