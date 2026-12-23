import { describe, it, expect, vi } from "vitest";
import { runTangolSyncStep, cityTranslations, type TangolReadApi, type TangolSyncRepo } from "./sync";
import { TangolError } from "./api";
import type { TangolSyncState } from "./lib/sync-plan";
import type { ExistingCity } from "./lib/cities";
import { parseTourRates, type TangolTour } from "./lib/schemas";
import type { AgencyTripPlace } from "./lib/catalog-rules";

const now = new Date("2026-11-12T18:00:00Z");

const tour = (tourId: number, over: Partial<TangolTour> = {}): TangolTour => ({
  tourId, name: `Tour ${tourId}`, languageCode: 0, currency: 0, minRate: 50, duration: "3 Horas",
  homePic: "https://cdn.ejemplo/portada.jpg", typeCode: "EXC", subTypeCode: "CITY", tourType: 1, months: [], details: null, ...over,
});

/** Tarifas como las entrega la pasarela, pasadas por el esquema real (REQ-1542). */
const tarifas = (tourId: number) => parseTourRates(tarifasCrudas(tourId));

const tarifasCrudas = (tourId: number) => ({
  TourId: tourId,
  Currency: "USD",
  ListTourOption: [{ Code: "A", Description: "Regular", MinRate: 100, StartTime: "09:00", HoursBooking: 24, HoursCancelation: 48 }],
  ListTourRate: [{ TourOption: "A", Currency: "USD", PaxFrom: 1, PaxTo: 4, RackRateAdu: 100, RackRateChd: 50, RackRateInf: null, ValidFrom: null, ValidTo: null }],
  ListBlackDate: [],
});

const CIUDADES: ExistingCity[] = [
  { id: 10, countryId: 1, iso2: "AR", slug: "buenos-aires", stateCode: null, geonameid: null, translations: { es: "Buenos Aires" } },
  { id: 11, countryId: 2, iso2: "PE", slug: "cusco", stateCode: null, geonameid: null, translations: { es: "Cusco" } },
];
const PAISES = [
  { id: 1, code: "AR", iso2: "AR" },
  { id: 2, code: "PE", iso2: "PE" },
];

/** Repositorio espía: no escribe nada, solo anota qué se le pidió. */
function spyRepo(state: TangolSyncState | null = null) {
  const escrituras: string[] = [];
  const guardado: unknown[] = [];
  const repo: TangolSyncRepo = {
    getState: async () => state,
    saveState: async (s) => { escrituras.push("saveState"); guardado.push(s); },
    existingCountries: async () => PAISES,
    existingCities: async () => CIUDADES,
    upsertCountries: async (r) => { escrituras.push(`upsertCountries:${r.length}`); guardado.push(r); },
    upsertCities: async (r) => { escrituras.push(`upsertCities:${r.length}`); guardado.push(r); },
    upsertTours: async (r) => { escrituras.push(`upsertTours:${r.length}`); guardado.push(r); },
  };
  return { repo, escrituras, guardado };
}

function fakeApi(over: Partial<TangolReadApi> = {}): TangolReadApi {
  return {
    getCountries: async () => ({
      items: [
        { isoCode: "AR", name: "Argentina", toursQty: 300 },
        { isoCode: "PE", name: "Perú", toursQty: 200 },
        { isoCode: "MX", name: "México", toursQty: 40 },
      ],
      discarded: 0,
    }),
    getDestinations: async (code) => ({
      items: code === "AR"
        ? [{ id: 100, name: "Buenos Aires", countryCode: "AR", toursQty: 5 }]
        : [{ id: 200, name: "Cusco", countryCode: "PE", toursQty: 3 }],
      discarded: 0,
    }),
    getTourList: async ({ destinationId }) => ({
      items: destinationId === 100 ? [tour(1234)] : [tour(5678)],
      discarded: destinationId === 100 ? 1 : 0,
    }),
    getTourRates: async ({ tourId }) => tarifas(Number(tourId)),
    ...over,
  };
}

const sinPaisesNuevos = () => ({ mapeo: [], nuevos: [], pendientes: [] });

const correr = (over: Partial<Parameters<typeof runTangolSyncStep>[0]> = {}, repo = spyRepo().repo, agencyTrips: AgencyTripPlace[] = []) =>
  runTangolSyncStep({ api: fakeApi(), repo, now, agencyTrips, planCountries: sinPaisesNuevos, ...over });

describe("REQ-3463: un paso del sync de Tangol", () => {
  it("REQ-3464: el ensayo (modo por omisión) no escribe NADA, ni el avance", async () => {
    const { repo, escrituras } = spyRepo();
    const report = await runTangolSyncStep({ api: fakeApi(), repo, now, agencyTrips: [], planCountries: sinPaisesNuevos });
    expect(report.ensayo).toBe(true);
    expect(escrituras).toEqual([]);
    // Y aun así reporta lo que haría.
    expect(report.action).toBe("start");
    expect(report.conteo).toMatchObject({ destinos: 2, tours: 2, escritos: 2 });
  });

  it("REQ-3463: con ensayo apagado escribe ciudades, tours y el avance, en ese orden", async () => {
    const { repo, escrituras, guardado } = spyRepo();
    const report = await correr({ ensayo: false }, repo);
    expect(escrituras).toEqual(["upsertTours:2", "saveState"]);
    expect(report.conteo).toMatchObject({ escritos: 2, ciudadesNuevas: 0 });
    const filas = guardado[0] as { tour: { providerId: string; externalId: number } }[];
    expect(filas.map((f) => [f.tour.providerId, f.tour.externalId])).toEqual([["tangol", 1234], ["tangol", 5678]]);
    // REQ-11515: el último lote deja la corrida «in_progress»; el paso siguiente es «finish» (cierre y presencia).
    expect(guardado[1]).toMatchObject({ status: "in_progress", nextPage: 3, totalPages: 2, runStartedAt: now });
  });

  it("REQ-3502: por omisión cada tour se escribe con la categoría de su TypeCode|SubTypeCode real (mapping/tangol.json)", async () => {
    const { repo, guardado } = spyRepo();
    const api = fakeApi({
      getTourList: async ({ destinationId }) => ({
        items: destinationId === 100 ? [tour(1234, { typeCode: "TRASLADO", subTypeCode: "IN" })] : [tour(5678, { typeCode: "VIAJES", subTypeCode: "CLASICOS" })],
        discarded: 0,
      }),
    });
    await correr({ ensayo: false, api }, repo);
    const filas = guardado[0] as { tour: { externalId: number; categoryId: number } }[];
    expect(filas.map((f) => [f.tour.externalId, f.tour.categoryId])).toEqual([[1234, 9_000_011], [5678, 9_000_018]]);
  });

  it("REQ-10730: el reporte lista los pares TypeCode|SubTypeCode que el mapeo no conoce, con sus tours; lo mapeado no sale", async () => {
    const api = fakeApi({
      getTourList: async ({ destinationId }) => ({
        items: destinationId === 100
          ? [tour(1234, { typeCode: "WELLNESS", subTypeCode: "SPA", name: "Spa en Bariloche" }), tour(1235, { typeCode: "WELLNESS", subTypeCode: "SPA", name: "Termas" })]
          : [tour(5678, { typeCode: "VIAJES", subTypeCode: "CLASICOS" })],
        discarded: 0,
      }),
    });
    const r = await correr({ api });
    expect(r.tiposNuevos).toEqual([{ proveedor: "tangol", clave: "WELLNESS|SPA", tours: 2, ejemplos: ["Spa en Bariloche", "Termas"] }]);
  });

  it("REQ-10730: con todos los pares conocidos, tiposNuevos va vacío", async () => {
    const api = fakeApi({
      getTourList: async ({ destinationId }) => ({
        items: destinationId === 100 ? [tour(1234, { typeCode: "TRASLADO", subTypeCode: "IN" })] : [tour(5678, { typeCode: "VIAJES", subTypeCode: "CLASICOS" })],
        discarded: 0,
      }),
    });
    const r = await correr({ api });
    expect(r.tiposNuevos).toEqual([]);
  });

  it("REQ-10510: las tarifas se piden en USD por omisión (antes «0» = moneda por omisión de Tangol, que daba ARS)", async () => {
    const pedidas: { tourId: number; currency: string; languageCode: string }[] = [];
    const api = fakeApi({ getTourRates: async (p) => { pedidas.push(p); return tarifas(Number(p.tourId)); } });
    await correr({ api });
    expect(pedidas.map((p) => p.currency)).toEqual(["USD", "USD"]);
    pedidas.length = 0;
    await correr({ api, ratesCurrency: "ARS" });
    expect(pedidas.map((p) => p.currency)).toEqual(["ARS", "ARS"]);
  });

  it("REQ-10510: el reporte dice qué moneda se pidió y cuántos tours vinieron en cada moneda que DEVOLVIÓ Tangol", async () => {
    const api = fakeApi({
      getTourRates: async ({ tourId }) => {
        const crudas = tarifasCrudas(Number(tourId));
        return Number(tourId) === 5678
          ? parseTourRates({ ...crudas, Currency: "ARS", ListTourRate: crudas.ListTourRate.map((r) => ({ ...r, Currency: "ARS" })) })
          : parseTourRates(crudas);
      },
    });
    const report = await correr({ api });
    expect(report.monedaPedida).toBe("USD");
    expect(report.monedas).toEqual({ USD: 1, ARS: 1 });
  });

  it("REQ-10510: la fila guarda la moneda que devolvió Tangol, no la pedida", async () => {
    const { repo, guardado } = spyRepo();
    const api = fakeApi({
      getTourRates: async ({ tourId }) => {
        const crudas = tarifasCrudas(Number(tourId));
        return parseTourRates({ ...crudas, Currency: "ARS", ListTourRate: crudas.ListTourRate.map((r) => ({ ...r, Currency: "ARS" })) });
      },
    });
    await correr({ ensayo: false, api }, repo);
    const filas = guardado[0] as { tour: { priceCurrency: string } }[];
    expect(filas.map((f) => f.tour.priceCurrency)).toEqual(["ARS", "ARS"]);
  });

  it("REQ-10981: México también se le pide a Tangol (reemplaza a REQ-3373)", async () => {
    const getDestinations = vi.fn(fakeApi().getDestinations);
    await correr({ api: fakeApi({ getDestinations }) });
    expect(getDestinations.mock.calls.map((c) => c[0])).toEqual(["AR", "MX", "PE"]);
  });

  it("REQ-3463: la ciudad reservada a Inca World no se escribe y queda contada", async () => {
    const { repo, escrituras, guardado } = spyRepo();
    await correr({ ensayo: false }, repo, [{ agency: "Inca World Peru", countries: ["PE"], cities: ["Cusco"] }]);
    expect(escrituras).toEqual(["upsertTours:1", "saveState"]);
    const filas = guardado[0] as { tour: { externalId: number } }[];
    expect(filas.map((f) => f.tour.externalId)).toEqual([1234]);
  });

  it("REQ-3463: si falla la lista de tours de un destino, se cuenta y la corrida sigue (regla 8)", async () => {
    const { repo, escrituras } = spyRepo();
    const api = fakeApi({
      getTourList: async ({ destinationId }) => {
        if (destinationId === 200) throw new Error("502 de la pasarela");
        return { items: [tour(1234)], discarded: 0 };
      },
    });
    const report = await correr({ api, ensayo: false }, repo);
    expect(escrituras).toEqual(["upsertTours:1", "saveState"]);
    expect(report.errores).toEqual([{ donde: "tours del destino 200 (Cusco)", error: "502 de la pasarela" }]);
    expect(report.conteo).toMatchObject({ escritos: 1 });
  });

  it("REQ-3463: si falla la tarifa de un tour, ese tour se descarta y los demás entran", async () => {
    const { repo } = spyRepo();
    const api = fakeApi({
      getTourRates: async ({ tourId }) => {
        if (Number(tourId) === 5678) throw new Error("timeout");
        return tarifas(Number(tourId));
      },
    });
    const report = await correr({ api, ensayo: false }, repo);
    expect(report.conteo).toMatchObject({ tours: 2, escritos: 1, descartados: 1 });
    expect(report.descartados[0]).toMatchObject({ tourId: 5678, reason: "sin-precio-publico" });
    expect(report.errores[0].donde).toBe("tarifas del tour 5678");
  });

  it("REQ-3463: con la lista de destinos incompleta el paso se detiene SIN escribir", async () => {
    const { repo, escrituras } = spyRepo();
    const api = fakeApi({
      getDestinations: async (code) => {
        if (code === "PE") throw new Error("403 de la pasarela");
        return { items: [{ id: 100, name: "Buenos Aires", countryCode: "AR", toursQty: 5 }], discarded: 0 };
      },
    });
    const report = await correr({ api, ensayo: false }, repo);
    expect(report.action).toBe("abort");
    expect(report.abortReason).toMatch(/lista completa de destinos/);
    expect(escrituras).toEqual([]);
  });

  it("REQ-3463: los registros que la validación tiró se cuentan aparte", async () => {
    const report = await correr();
    expect(report.invalidos).toBe(1);
  });

  it("REQ-3505: el reporte compara lo que dice cada destino contra lo que llegó en la lista", async () => {
    // Buenos Aires dice 5 y llegan 1 + 1 tirado; Cusco dice 3 y llega 1.
    const report = await correr();
    expect(report.cuadre).toMatchObject({ declarados: 8, recibidos: 2, invalidos: 1, diferencia: -5 });
    expect(report.cuadre?.destinos.map((d) => [d.id, d.diferencia])).toEqual([[100, -3], [200, -2]]);
  });

  it("REQ-3505: un destino cuya lista falló sale aparte en el cuadre, no como «faltan tours»", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const api = fakeApi({
      getTourList: async ({ destinationId }) => {
        if (destinationId === 200) throw new Error("HTTP 504");
        return { items: [tour(1234)], discarded: 0 };
      },
    });
    const report = await correr({ api });
    expect(report.cuadre).toMatchObject({ declarados: 5, recibidos: 1, sinLista: 1 });
  });

  it("REQ-10518: con `reiniciar` una corrida cerrada hoy vuelve a empezar desde el destino 1 (refresca todo el catálogo)", async () => {
    const { repo, escrituras, guardado } = spyRepo({ status: "completed", nextPage: 3, totalPages: 2, runStartedAt: now });
    const report = await correr({ ensayo: false, reiniciar: true }, repo);
    expect(report.action).toBe("start");
    expect(escrituras).toEqual(["upsertTours:2", "saveState"]);
    expect(guardado[1]).toMatchObject({ runStartedAt: now, status: "in_progress", nextPage: 3 }); // REQ-11515: 2 destinos en el fixture, un solo lote
  });
  it("REQ-3463: una corrida ya cerrada no vuelve a pedir ni a escribir", async () => {
    const { repo, escrituras } = spyRepo({ status: "completed", nextPage: 3, totalPages: 2, runStartedAt: now });
    const report = await correr({ ensayo: false }, repo);
    expect(report.action).toBe("idle");
    expect(escrituras).toEqual([]);
  });

  it("REQ-3463: pasado el último destino solo cierra la corrida", async () => {
    const { repo, escrituras, guardado } = spyRepo({ status: "in_progress", nextPage: 9, totalPages: 2, runStartedAt: now });
    const report = await correr({ ensayo: false }, repo);
    expect(report.action).toBe("finish");
    expect(escrituras).toEqual(["saveState"]);
    expect(guardado[0]).toMatchObject({ status: "completed" });
  });

  it("REQ-11515: tras el último lote el siguiente paso es «finish» (el cierre de la corrida sí corre)", async () => {
    const { repo, guardado } = spyRepo();
    await correr({ ensayo: false }, repo);
    const estado = guardado[1] as { status: string; nextPage: number; totalPages: number; runStartedAt: Date };
    const { repo: repo2 } = spyRepo(estado);
    const report = await correr({ ensayo: false }, repo2);
    expect(report.action).toBe("finish");
  });

  it("REQ-11515: «finish» conserva el inicio de la corrida y el avance (no los borra a 1, 0 y null)", async () => {
    const { repo, guardado } = spyRepo({ status: "in_progress", nextPage: 3, totalPages: 2, runStartedAt: now });
    await correr({ ensayo: false }, repo);
    expect(guardado[0]).toMatchObject({ status: "completed", nextPage: 3, totalPages: 2, runStartedAt: now });
  });

  it("REQ-11514: si falla la lista de un destino, la corrida queda «parcial» y el cierre no retira nada", async () => {
    const { repo, guardado } = spyRepo();
    await correr({ ensayo: false, api: fakeApi({ getTourList: async ({ destinationId }) => { if (destinationId === 100) throw new Error("pasarela 502"); return { items: [tour(5678)], discarded: 0 }; } }) }, repo);
    expect(guardado.at(-1)).toMatchObject({ status: "in_progress_parcial" });
  });

  it("REQ-11514: una corrida ya parcial sigue parcial en los lotes siguientes aunque ese lote salga bien", async () => {
    const { repo, guardado } = spyRepo({ status: "in_progress_parcial", nextPage: 1, totalPages: 2, runStartedAt: now });
    await correr({ ensayo: false }, repo);
    expect(guardado.at(-1)).toMatchObject({ status: "in_progress_parcial" });
  });

  it("REQ-3463: retoma el lote donde quedó, sin repetir destinos", async () => {
    const { repo } = spyRepo({ status: "in_progress", nextPage: 2, totalPages: 2, runStartedAt: now });
    const report = await correr({ ensayo: false, batch: 1 }, repo);
    expect(report.action).toBe("continue");
    expect(report.lote).toEqual({ from: 2, to: 2 });
    expect(report.conteo).toMatchObject({ destinos: 1 });
  });

  it("REQ-3462: los países propios del proveedor se dan de alta con su iso2", async () => {
    const { repo, escrituras, guardado } = spyRepo();
    await correr({
      ensayo: false,
      planCountries: () => ({
        mapeo: [],
        nuevos: [{ id: 9_000_001, code: "PY", iso2: "PY", translations: { es: "Paraguay", en: "Paraguay" } }],
        pendientes: [],
      }),
    }, repo);
    expect(escrituras[0]).toBe("upsertCountries:1");
    expect(guardado[0]).toEqual([{ id: 9_000_001, code: "PY", iso2: "PY", translations: { es: "Paraguay", en: "Paraguay" } }]);
  });

  it("REQ-3463: una ciudad nueva del proveedor se crea con el mismo nombre en los 6 idiomas", () => {
    expect(cityTranslations("El Calafate")).toEqual({
      en: "El Calafate", es: "El Calafate", pt: "El Calafate", de: "El Calafate", fr: "El Calafate", it: "El Calafate",
    });
  });
});

describe("REQ-10528: el detalle se pide con GetTourDetailsList (la lista nunca trae TourDetails, INC-017)", () => {
  const crudo = (TourId: number) => ({ TourId, Summary: `Resumen ${TourId}`, Description: `Paseo ${TourId} por la ciudad.`, PicList: [`https://img.ejemplo/${TourId}-1.jpg`, `https://img.ejemplo/${TourId}-2.jpg`], StartPoint: `Punto ${TourId}`, CancelationPolicy: "Sin cargo hasta 24 h antes." });
  type Fila = { tour: { externalId: number; images: string[]; meetingPoint: { title?: string }; cancellationPolicy: string | null }; translations: { description: string | null; brief: string | null }[] };

  it("REQ-10528: pide el detalle de los tours del destino, lo pega por TourId y llega a la fila", async () => {
    const pedidos: unknown[] = [];
    const { repo, guardado } = spyRepo();
    await correr({ ensayo: false, api: fakeApi({ getTourDetailsList: async (p) => { pedidos.push(p); return p.tourIds.map(crudo).reverse(); } }) }, repo);
    expect(pedidos).toEqual([{ tourIds: [1234], languageCode: "0", currency: "USD" }, { tourIds: [5678], languageCode: "0", currency: "USD" }]);
    const filas = guardado[0] as Fila[];
    const f = filas.find((x) => x.tour.externalId === 1234)!;
    expect(f.translations[0].description).toBe("Paseo 1234 por la ciudad.");
    expect(f.translations[0].brief).toBe("Resumen 1234");
    expect(f.tour.images).toEqual(["https://cdn.ejemplo/portada.jpg", "https://img.ejemplo/1234-1.jpg", "https://img.ejemplo/1234-2.jpg"]);
    expect(f.tour.meetingPoint.title).toBe("Punto 1234");
    expect(f.tour.cancellationPolicy).toBe("Sin cargo hasta 24 h antes.");
  });

  it("REQ-10528: de 50 en 50 (límite de la pasarela)", async () => {
    const pedidos: number[][] = [];
    const muchos = Array.from({ length: 120 }, (_, i) => tour(i + 1));
    await correr({ api: fakeApi({ getTourList: async ({ destinationId }) => ({ items: destinationId === 100 ? muchos : [], discarded: 0 }), getTourDetailsList: async (p) => { pedidos.push(p.tourIds); return []; } }) });
    expect(pedidos.map((p) => p.length)).toEqual([50, 50, 20]);
  });

  // REQ-11516 reemplaza el criterio «se escribe igual» de REQ-10528 (PO, tarjeta 18-12-2026 00:43 UTC: «Conservar la ficha anterior»).
  it("REQ-11516: si el detalle falla, el tour NO se reescribe (se conserva la ficha guardada), cuenta como visto y el error se reporta", async () => {
    const { repo, guardado } = spyRepo();
    const vistos: number[][] = [];
    repo.marcarVistos = async (ids) => { vistos.push([...ids]); };
    const report = await correr({ ensayo: false, api: fakeApi({ getTourDetailsList: async () => { throw new Error("pasarela 502"); } }) }, repo);
    expect((guardado.filter(Array.isArray).flat() as Fila[]).filter((f) => f?.tour).map((f) => f.tour.externalId)).toEqual([]);
    expect(vistos.flat().sort()).toEqual([1234, 5678]);
    expect(report.errores.filter((e) => e.donde.startsWith("detalle de tours del destino"))).toHaveLength(2);
  });

  it("REQ-11516: si solo falla el detalle de un destino, el otro destino se escribe normal", async () => {
    const { repo, guardado } = spyRepo();
    repo.marcarVistos = async () => undefined;
    await correr({ ensayo: false, api: fakeApi({ getTourDetailsList: async (p) => { if (p.tourIds.includes(1234)) throw new Error("pasarela 502"); return p.tourIds.map(crudo); } }) }, repo);
    expect((guardado.filter(Array.isArray).flat() as Fila[]).filter((f) => f?.tour).map((f) => f.tour.externalId)).toEqual([5678]);
  });

  it("REQ-11516: el cliente real lanza error si la pasarela no devuelve un arreglo de detalles", async () => {
    const { createTangolApi } = await import("./api");
    const fetchFalso = (async () => new Response(JSON.stringify({ error: "x" }), { status: 200 })) as unknown as typeof fetch;
    const api = createTangolApi({ config: { gatewayUrl: "https://pasarela.ejemplo", secret: "s" }, fetch: fetchFalso });
    await expect(api.getTourDetailsList({ tourIds: [9], languageCode: "0", currency: "USD" })).rejects.toThrow();
  });

  it("REQ-10528: el cliente real de Tangol expone getTourDetailsList por la pasarela", async () => {
    const { createTangolApi } = await import("./api");
    const llamadas: { op: string; body: unknown }[] = [];
    const fetchFalso = (async (_u: string, init: RequestInit) => { const b = JSON.parse(String(init.body)); llamadas.push(b); return new Response(JSON.stringify([crudo(9)]), { status: 200 }); }) as unknown as typeof fetch;
    const api = createTangolApi({ config: { gatewayUrl: "https://pasarela.ejemplo", secret: "s" }, fetch: fetchFalso });
    const r = await api.getTourDetailsList({ tourIds: [9], languageCode: "0", currency: "USD" });
    expect(r).toHaveLength(1);
    expect(JSON.stringify(llamadas[0])).toContain("getTourDetailsList");
  });
});

describe("REQ-11049: una falla pasajera de tarifas no oculta tours de Tangol", () => {
  it("REQ-11049: si la tarifa falla por tiempo o 5xx, se reintenta una vez y el tour se escribe", async () => {
    let intentos = 0;
    const api = fakeApi({ getTourRates: async ({ tourId }) => { if (Number(tourId) === 1234 && intentos++ === 0) throw new TangolError("Pasarela respondió 502", 502); return tarifas(Number(tourId)); } });
    const report = await correr({ api, esperar: async () => undefined });
    expect(intentos).toBe(2);
    expect(report.conteo).toMatchObject({ escritos: 2 });
  });
  it("REQ-11049: un 4xx no se reintenta", async () => {
    let intentos = 0;
    const api = fakeApi({ getTourRates: async ({ tourId }) => { if (Number(tourId) === 1234) { intentos++; throw new TangolError("no existe", 404); } return tarifas(Number(tourId)); } });
    await correr({ api, esperar: async () => undefined });
    expect(intentos).toBe(1);
  });
  it("REQ-11049: si la tarifa sigue fallando, el tour cuenta como visto (no avanza a oculto) aunque no se reescriba", async () => {
    const { repo, guardado } = spyRepo();
    const vistos: number[][] = [];
    repo.marcarVistos = async (ids) => { vistos.push([...ids]); };
    const api = fakeApi({ getTourRates: async ({ tourId }) => { if (Number(tourId) === 1234) throw new TangolError("timeout", 0); return tarifas(Number(tourId)); } });
    await correr({ api, ensayo: false, esperar: async () => undefined }, repo);
    expect(vistos).toEqual([[1234]]);
    expect(guardado.length).toBeGreaterThan(0);
  });
});

describe("REQ-11641: detalle que no llega de un tour suelto", () => {
  it("REQ-11641: si la respuesta omite un tour, su ficha no se reescribe y cuenta como visto", async () => {
    const { repo, guardado } = spyRepo();
    const report = await correr({ ensayo: false, api: fakeApi({ getTourDetailsList: async (p) => p.tourIds.filter((id) => id !== 1234).map((TourId) => ({ TourId, Description: "Paseo." })) }) }, repo);
    const filas = guardado.find((g) => (g as { tour?: unknown }[])[0]?.tour) as { tour: { externalId: number } }[];
    expect(filas.map((f) => f.tour.externalId)).not.toContain(1234);
    expect(filas.length).toBeGreaterThan(0);
    expect(report.errores.some((e) => e.error.includes("1234"))).toBe(true);
  });
});
