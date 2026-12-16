// REQ-11008 (lote 01). npx vitest run src/map/lib/trips.req11008-l01.test.ts
import { describe, expect, it } from "vitest";
import { placeTrips, placeKey, type MapTrip } from "./trips";

const cities = [{ id: 10, iso2: "PE", translations: { es: "Cusco" } }];
const trip = (over: Partial<MapTrip>): MapTrip => ({
  id: "t", slug: "t", title: "Viaje", image: null, priceFrom: 100, currency: "USD", countries: ["PE"], cities: ["Cusco"], meetingPoints: [], ...over,
});

// REQ-1576
describe("REQ-1576: un lugar con solo viajes de agencia lleva pin propio (gate A)", () => {
  it("REQ-1576: Chachapoyas, sin ciudad en el catálogo, sale como pin propio en el punto de encuentro y no se omite", () => {
    const r = placeTrips([trip({ id: "k", cities: ["Chachapoyas"], meetingPoints: [{ name: "Plaza de Armas", lat: -6.229, lng: -77.872 }] })], cities);
    expect(r.byCity.size).toBe(0);
    expect(r.places).toHaveLength(1);
    expect(r.places[0]).toMatchObject({ key: placeKey("PE", "Chachapoyas"), name: "Chachapoyas", lat: -6.229, lng: -77.872 });
    expect(r.places[0].trips.map((t) => t.id)).toEqual(["k"]);
  });
});
