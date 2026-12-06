import { describe, it, expect } from "vitest";
import { cityPagesFromTree } from "./guias-catalog";
import { destinationTree } from "./catalog";
import { fx, tour } from "../fixtures/destinos";

// REQ-11114 (punto 2 del PO, 5-12-2026): /api/guias/ciudades trae providerIds solo de proveedores no FREETOUR con tours
// activos, sin netos, comisiones ni precios. La ruta devuelve tal cual cityPagesFromTree(getDestinations()).
const tree = destinationTree({ ...fx, now: new Date("2026-12-06T12:00:00Z"), trips: [], tours: [
  tour(10, 1, { title: "Centro", reviews: 50, providerId: "freetour" }),
  tour(10, 1, { title: "Teotihuacán", price: 80, reviews: 20, providerId: "tangol" }),
  tour(10, 1, { title: "Xochimilco", price: 40, reviews: 10, providerId: "bemyguest" }),
  tour(20, 2, { title: "Cusco libre", reviews: 30, providerId: "freetour" }),
] });

describe("REQ-11114: contrato de /api/guias/ciudades con providerIds", () => {
  it("REQ-11114: cada ciudad trae solo key, path, tours, indexed y providerIds (sin precios, netos ni comisiones)", () => {
    const pages = cityPagesFromTree(tree);
    expect(pages.length).toBeGreaterThan(0);
    for (const p of pages) expect(Object.keys(p).sort()).toEqual(["indexed", "key", "path", "providerIds", "tours"]);
    expect(JSON.stringify(pages)).not.toMatch(/price|precio|net|comisi|commission/i);
  });
  it("REQ-11114: providerIds lista los proveedores no FREETOUR de la ciudad; una ciudad solo FREETOUR trae []", () => {
    const pages = cityPagesFromTree(tree);
    const withOthers = pages.filter((p) => p.providerIds.length);
    expect(withOthers).toHaveLength(1);
    expect(withOthers[0].providerIds).toEqual(["bemyguest", "tangol"]);
    expect(pages.flatMap((p) => p.providerIds)).not.toContain("freetour");
  });
});
