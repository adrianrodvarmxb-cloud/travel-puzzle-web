import { describe, expect, it } from "vitest";
import type { TripCard } from "@/trips/public-load";
import { packOwnTrips, unpackOwnTrips } from "./own-trips-payload";
import { compactOwnTrips, expandOwnTrips, packTripsForBrowser, unpackTripsInBrowser } from "./own-trips-compact";

const NOTE = "Tipo de cambio FIX Banxico 01/12/2026: 19.6533";
const card = (over: Partial<TripCard> = {}): TripCard => ({
  id: "tas-bor-01", path: "/viajes/malasia/lo-mejor-de-borneo-tas-my-c06-002", code: "TAS-MY-C06-002", kind: "circuito",
  title: "Lo mejor de Borneo", summary: "6 días en circuito regular.", image: "/api/viajes/foto/trips/1762500000-tasbor011.jpg",
  countries: ["MY"], places: "Malasia", cities: ["Kuala Lumpur", "Sandakan"], durationDays: 6,
  price: { main: "MXN $33,372", original: "USD $1,698", rateNote: NOTE },
  priceFrom: 1698, priceFromEur: 1555, languages: ["es"], dates: ["2027-01-06", "2027-01-13", "2027-01-14", "2027-01-15"], group: "varios-dias",
  freeCancel: true, private: false, hotelPickup: false, createdAt: 1793957444311, durationMinutes: 8640,
  agencyId: "ag-tas", dayTrip: false, mapPoint: { lat: 2.7456, lng: 101.7072 }, currency: "USD", provider: "Turismo Asiático", formato: "circuito",
  ...over,
});

const seenByBrowser = (t: TripCard): TripCard => {
  const { agencyId: _a, dayTrip: _d, ...rest } = t;
  return rest;
};

const variedad = (): TripCard[] => [
  card(),
  card({ id: "b", dates: [], durationDays: null, durationMinutes: null, price: null, mapPoint: null, image: null, provider: null }),
  card({ id: "c", price: { main: "MXN $450", original: null, rateNote: null }, durationMinutes: 180, kind: "tour", formato: "visita-guiada" }),
  card({ id: "d", path: "/destinos/peru/otro-camino", code: "", image: "https://cdn.ejemplo.com/a.jpg", formato: undefined, provider: undefined, mapPoint: undefined, priceFromEur: undefined }),
  card({ id: "e", price: { main: "EUR 90", original: null, rateNote: "Pagas en la moneda del operador" }, currency: "EUR", provider: "Extime Travel" }),
];

describe("REQ-10979 parte 2: ownTrips de /tours con tabla de textos repetidos y números cortos", () => {
  it("REQ-10979: compactar y expandir deja igual lo que ya llegaba al navegador (rutas, fotos, fechas, mapa, precio, proveedor)", () => {
    const packed = packOwnTrips(variedad());
    expect(expandOwnTrips(compactOwnTrips(packed))).toEqual(packed);
    expect(unpackTripsInBrowser(packTripsForBrowser(variedad()))).toEqual(variedad().map(seenByBrowser));
    expect(unpackOwnTrips(expandOwnTrips(compactOwnTrips(packed)))).toEqual(variedad().map(seenByBrowser));
  });

  it("REQ-10979: la nota del tipo de cambio y el proveedor viajan una sola vez en la tabla", () => {
    const cards = Array.from({ length: 20 }, (_, i) => card({ id: `t${i}` }));
    const out = packTripsForBrowser(cards);
    const json = JSON.stringify(out);
    expect(json.split(NOTE).length - 1).toBe(1);
    expect(json.split("Turismo Asiático").length - 1).toBe(1);
    expect(out.notes).toEqual([NOTE, "Turismo Asiático"]);
  });

  it("REQ-10979: el código no se repite en la ruta y el prefijo de la foto no viaja", () => {
    const json = JSON.stringify(packTripsForBrowser([card()]));
    expect(json).not.toContain("/viajes/");
    expect(json).not.toContain("tas-my-c06-002");
    expect(json).not.toContain("/api/viajes/foto/");
  });

  it("REQ-10979: el filtro de fecha da lo mismo con las fechas como número de día (cambio de mes y de año)", async () => {
    const { matchesToursFilter } = await import("@/trips/lib/public");
    const dates = ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-05", "2027-02-28", "2027-03-01"];
    const t = card({ dates });
    const back = unpackTripsInBrowser(packTripsForBrowser([t]))[0];
    expect(back.dates).toEqual(dates);
    for (const date of ["2026-12-31", "2027-01-02", "2027-01-05", "2027-03-01", "2027-03-02"]) {
      expect(matchesToursFilter(back, { countryCode: null, kind: "all", date })).toBe(matchesToursFilter(t, { countryCode: null, kind: "all", date }));
    }
  });

  it("REQ-10979: 246 viajes como los de producción pesan al menos 25 % menos que la versión de #847", () => {
    const weekly = Array.from({ length: 4 }, (_, i) => new Date(Date.UTC(2027, 0, 3 + 7 * i)).toISOString().slice(0, 10));
    const cards = Array.from({ length: 246 }, (_, i) => card({ id: `t${i}`, dates: weekly, provider: i % 2 ? "Extime Travel" : "Fantástica China" }));
    const v1 = JSON.stringify(packOwnTrips(cards)).length;
    const v2 = JSON.stringify(packTripsForBrowser(cards)).length;
    expect(v2).toBeLessThan(v1 * 0.75);
  });
});

describe("REQ-11524: la ruta final de /destinos llega igual al navegador", () => {
  it("REQ-11524: un viaje con ruta de /destinos se empaca y desempaca sin cambiarla", () => {
    const t = card({ id: "d1", path: "/destinos/fr/paris/brujas-ext-eur-t01-119" });
    expect(unpackTripsInBrowser(packTripsForBrowser([t]))[0].path).toBe("/destinos/fr/paris/brujas-ext-eur-t01-119");
  });
});
