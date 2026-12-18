import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { destinationTree, findCity } from "./catalog";
import { fx, tour } from "../fixtures/destinos";
import { cityPage } from "./page-model";

// REQ-11218 (hallazgo de la revisión de diseño del 17-12-2026): la página de ciudad abría con los free tours.
const site = "https://travelpuzzle.com.mx";
const now = new Date("2026-11-05T12:00:00Z");
const tours = [
  tour(10, 1, { title: "Free centro", reviews: 2400 }),
  tour(10, 1, { title: "Free Coyoacán", reviews: 1000 }),
  tour(10, 1, { title: "Free Roma", reviews: 800 }),
].map((t) => ({ ...t, providerId: "freetour" }))
  .concat([
    tour(10, 1, { title: "Lucha libre", price: 40, reviews: 50 }),
    tour(10, 1, { title: "Teotihuacán", price: 60, reviews: 20 }),
  ].map((t) => ({ ...t, providerId: "tangol" })));
const tree = destinationTree({ ...fx, tours, trips: [], now });
const cdmx = findCity(tree, "mx", "ciudad-de-mexico")!;
const list = (ld: unknown[]) => ld.find((x) => (x as { "@type": string })["@type"] === "ItemList") as { itemListElement: { name: string }[] };

describe("REQ-11218: en la página de ciudad, lo que tiene costo va primero", () => {
  it("REQ-11218: el ItemList pone primero lo con costo y al final los free tours", () => {
    const names = list(cityPage(cdmx.country, cdmx.city, site).jsonLd).itemListElement.map((i) => i.name);
    expect(names.slice(0, 2).sort()).toEqual(["Lucha libre", "Teotihuacán"]);
    expect(names.slice(2).every((n) => n.startsWith("Free"))).toBe(true);
  });
  it("REQ-11218: «Actividades destacadas» empieza por lo con costo y completa con free tours", () => {
    expect(cityPage(cdmx.country, cdmx.city, site).featured!.items.map((i) => i.title)).toEqual(["Lucha libre", "Teotihuacán", "Free centro"]);
  });
  it("REQ-11218: la sección de tours con costo se pinta antes que la de Pieza libre", () => {
    const src = readFileSync("src/app/destinos/[pais]/[ciudad]/page.tsx", "utf8");
    expect(src.indexOf('id="tours"')).toBeGreaterThan(0);
    expect(src.indexOf('id="tours"')).toBeLessThan(src.indexOf('id="free-tours"'));
  });
});
