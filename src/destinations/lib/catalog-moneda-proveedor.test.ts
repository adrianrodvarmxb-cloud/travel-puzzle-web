import { describe, it, expect } from "vitest";
import { destinationTree, findCity, type TripRow } from "./catalog";
import { fx } from "../fixtures/destinos";

const now = new Date("2026-11-05T12:00:00Z");
const base: TripRow = { id: "tr1", slug: "teotihuacan-al-amanecer", title: "Teotihuacán al amanecer", image: null, countries: ["MX"], cities: ["Ciudad de Mexico"], priceLabel: "Desde EUR €475", updatedAt: "2026-11-03T00:00:00Z" };

describe("REQ-11458: tarjetas de ciudad con precio y moneda del proveedor", () => {
  it("REQ-11458: el viaje de agencia lleva su monto y moneda para pintar pesos finales + moneda del proveedor", () => {
    const t = destinationTree({ ...fx, tours: [], trips: [{ ...base, priceFrom: 475, currency: "EUR" }], now });
    const card = findCity(t, "mx", "ciudad-de-mexico")!.city.ownTrips[0];
    expect(card.ownPrice).toEqual({ amount: 475, currency: "EUR" });
  });
  it("REQ-11458: sin precio o sin moneda no inventa nada (se queda la etiqueta guardada)", () => {
    const t = destinationTree({ ...fx, tours: [], trips: [{ ...base, priceFrom: null }], now });
    const card = findCity(t, "mx", "ciudad-de-mexico")!.city.ownTrips[0];
    expect(card.ownPrice).toBeNull();
    expect(card.priceLabel).toBe("Desde EUR €475");
  });
});
