import { describe, it, expect } from "vitest";
import { destinationTree, cityToursSection } from "./catalog";
import { fx, tour } from "../fixtures/destinos";

// REQ-11116 (Regla A): la sección «Tours» de la ciudad junta tours de pago y viajes propios/de agencia; dentro de esa
// categoría van primero los que no son FREETOUR (en Cusco, los viajes de Inca World quedaban al final).
const tree = destinationTree({
  ...fx, now: new Date("2026-12-06T12:00:00Z"),
  tours: [tour(20, 2, { title: "Valle Sagrado (FT)", price: 30, reviews: 900, providerId: "freetour" }), tour(20, 2, { title: "Humantay (FT)", price: 25, reviews: 500, providerId: "freetour" })],
  trips: [{ id: "iw1", slug: "city-tour-cusco-iwp", kind: "tour", title: "City tour Inca World", image: null, countries: ["PE"], cities: ["Cusco"], priceLabel: null, updatedAt: "2026-12-01T00:00:00Z", agency: "Inca World Peru", agencyId: "a1" }],
});
const cusco = tree.flatMap((c) => c.cities).find((c) => c.slug === "cusco")!;

describe("REQ-11116: sección «Tours» de la ciudad con lo no FREETOUR primero", () => {
  it("REQ-11116: apagada, como antes: tours de pago y después los viajes", () => {
    expect(cityToursSection(cusco, false).map((t) => t.title)).toEqual(["Valle Sagrado (FT)", "Humantay (FT)", "City tour Inca World"]);
  });
  it("REQ-11116: encendida, el viaje de agencia va antes que los tours de FREETOUR; nada se pierde", () => {
    expect(cityToursSection(cusco, true).map((t) => t.title)).toEqual(["City tour Inca World", "Valle Sagrado (FT)", "Humantay (FT)"]);
  });
});
