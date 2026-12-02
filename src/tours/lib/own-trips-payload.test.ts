import { describe, expect, it } from "vitest";
import type { TripCard } from "@/trips/public-load";
import { PACKED_TRIP_FIELDS, packOwnTrips, unpackOwnTrips, packDates, unpackDates } from "./own-trips-payload";

const card = (over: Partial<TripCard> = {}): TripCard => ({
  id: "tas-bor-01", path: "/viajes/malasia/lo-mejor-de-borneo-tas-my-c06-002", code: "TAS-MY-C06-002", kind: "circuito",
  title: "Lo mejor de Borneo", summary: "6 días en circuito regular.", image: "/api/viajes/foto/trips/a.jpg",
  countries: ["MY"], places: "Malasia", cities: ["Kuala Lumpur", "Sandakan"], durationDays: 6,
  price: { main: "MXN $33,372", original: "USD $1,698", rateNote: "Tipo de cambio FIX Banxico 01/12/2026: 19.6533" },
  priceFrom: 1698, priceFromEur: 1555, languages: ["es"], dates: ["2027-01-06", "2027-01-13"], group: "varios-dias",
  freeCancel: false, private: false, hotelPickup: false, createdAt: 1793957444311, durationMinutes: 8640,
  agencyId: "ag-tas", dayTrip: false, mapPoint: { lat: 2.7456, lng: 101.7072 }, currency: "USD", provider: "Turismo Asiático", formato: "circuito",
  ...over,
});

/** Lo que el navegador de /tours recibe tras desempacar: igual, sin agencyId ni dayTrip. */
const seenByBrowser = (t: TripCard): TripCard => {
  const { agencyId: _a, dayTrip: _d, ...rest } = t;
  return rest;
};

describe("REQ-10979: ownTrips de /tours viajan compactos", () => {
  it("REQ-10979: las fechas viajan como tramos de días seguidos y se reconstruyen igual (cambio de mes y de año)", () => {
    const dates = ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-06", "2027-02-28", "2027-03-01"];
    const runs = packDates(dates);
    expect(runs).toEqual([["2026-12-30", 4], ["2027-01-06", 1], ["2027-02-28", 2]]);
    expect(unpackDates(runs)).toEqual(dates);
    expect(unpackDates(packDates([]))).toEqual([]);
  });

  it("REQ-10979: empacar y desempacar deja intactos todos los campos que usan los filtros, la tarjeta y el mapa", () => {
    const cards = [
      card(),
      card({ id: "b", dates: [], durationDays: null, durationMinutes: null, freeCancel: true, private: true, hotelPickup: true, price: null, mapPoint: null }),
      card({ id: "c", price: { main: "MXN $450", original: null, rateNote: null }, durationMinutes: 180, agencyId: null, dayTrip: true }),
    ];
    expect(unpackOwnTrips(packOwnTrips(cards))).toEqual(cards.map(seenByBrowser));
  });

  it("REQ-10979: el filtro de fecha da lo mismo con las fechas reconstruidas", async () => {
    const { matchesToursFilter } = await import("@/trips/lib/public");
    const dates = Array.from({ length: 50 }, (_, i) => new Date(Date.UTC(2026, 11, 2 + i)).toISOString().slice(0, 10));
    const t = card({ dates });
    const back = unpackOwnTrips(packOwnTrips([t]))[0];
    for (const date of ["2026-12-02", "2027-01-20", "2027-01-21", "2026-12-01"]) {
      expect(matchesToursFilter(back, { countryCode: null, kind: "all", date })).toBe(matchesToursFilter(t, { countryCode: null, kind: "all", date }));
    }
  });

  it("REQ-10979: la lista de campos que viaja al navegador queda fija (sin agencyId, dayTrip ni dates)", () => {
    const packed = packOwnTrips([card({ freeCancel: true, durationMinutes: 180 })])[0] as unknown as Record<string, unknown>;
    expect(Object.keys(packed).sort()).toEqual([...PACKED_TRIP_FIELDS].sort());
    expect(packed).not.toHaveProperty("agencyId");
    expect(packed).not.toHaveProperty("dayTrip");
    expect(packed).not.toHaveProperty("dates");
  });

  it("REQ-10979: los «no» y la duración en minutos que sale de los días no viajan", () => {
    const packed = packOwnTrips([card()])[0] as unknown as Record<string, unknown>;
    for (const k of ["freeCancel", "private", "hotelPickup", "durationMinutes"]) expect(packed).not.toHaveProperty(k);
  });

  it("REQ-10979: 246 viajes con 50 fechas cada uno pesan menos de la mitad", () => {
    const dates = Array.from({ length: 50 }, (_, i) => new Date(Date.UTC(2026, 11, 2 + i)).toISOString().slice(0, 10));
    const cards = Array.from({ length: 246 }, (_, i) => card({ id: `t${i}`, dates }));
    expect(JSON.stringify(packOwnTrips(cards)).length).toBeLessThan(JSON.stringify(cards).length / 2);
  });
});
