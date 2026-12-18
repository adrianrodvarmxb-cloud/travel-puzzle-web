import { describe, it, expect } from "vitest";
import { destinationTree, findCity } from "./catalog";
import { fx, tour } from "../fixtures/destinos";
import { countryPage, destinosPage } from "./page-model";

// REQ-11218 (hallazgo de la revisión SEO del 17-12-2026, frente #1122): «Actividades destacadas» de /destinos y de la
// página de país solo mostraba free tours (los más reseñados); con costo primero, como ya hace la ciudad (#1361).
const site = "https://travelpuzzle.com.mx";
const now = new Date("2026-11-05T12:00:00Z");
const tours = [
  tour(10, 1, { title: "Free centro", reviews: 2400 }),
  tour(10, 1, { title: "Free Coyoacán", reviews: 1000 }),
  tour(10, 1, { title: "Free Roma", reviews: 800 }),
].map((t) => ({ ...t, providerId: "freetour" }))
  .concat([tour(10, 1, { title: "Lucha libre", price: 40, reviews: 50 })].map((t) => ({ ...t, providerId: "tangol" })));
const tree = destinationTree({ ...fx, tours, trips: [], now });

describe("REQ-11218: Actividades destacadas con costo primero en /destinos y en el país", () => {
  it("REQ-11218: /destinos empieza por lo con costo y completa con free tours", () => {
    expect(destinosPage(tree, site).featured!.items.map((i) => i.title)).toEqual(["Lucha libre", "Free centro", "Free Coyoacán"]);
  });
  it("REQ-11218: la página de país también, y en inglés con su etiqueta", () => {
    const { country } = findCity(tree, "mx", "ciudad-de-mexico")!;
    expect(countryPage(country, site).featured!.items.map((i) => i.title)).toEqual(["Lucha libre", "Free centro", "Free Coyoacán"]);
    expect(countryPage(country, site, "en").featured!.label).not.toBe("Actividades destacadas");
  });
  it("REQ-11218 + REQ-11248: si solo hay free tours, salen ellos (orden, no filtro)", () => {
    const solo = destinationTree({ ...fx, tours: tours.slice(0, 3), trips: [], now });
    expect(destinosPage(solo, site).featured!.items.map((i) => i.title)).toEqual(["Free centro", "Free Coyoacán", "Free Roma"]);
  });
});
