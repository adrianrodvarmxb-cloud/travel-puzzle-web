import { describe, it, expect } from "vitest";
import { guidesIndexNonFreetourFirst, citiesWithOtherProviders } from "./guias-index";
import { destinationTree } from "./catalog";
import { fx, tour } from "../fixtures/destinos";

const index = [
  { pais: "mx", name: "México", count: 2, cities: [{ ciudad: "cdmx", nombre: "Ciudad de México", titulo: "", href: "/destinos/mx/cdmx#guia" }, { ciudad: "oaxaca", nombre: "Oaxaca", titulo: "", href: "/destinos/mx/oaxaca#guia" }] },
  { pais: "pe", name: "Perú", count: 1, cities: [{ ciudad: "cusco", nombre: "Cusco", titulo: "", href: "/destinos/pe/cusco#guia" }] },
];

describe("REQ-11116: en /guias van primero las ciudades con algún proveedor no FREETOUR (Regla A)", () => {
  it("REQ-11116: dentro de cada país y entre países, primero los que tienen otros proveedores; el resto conserva su orden", () => {
    const out = guidesIndexNonFreetourFirst(index, new Set(["/destinos/mx/oaxaca", "/destinos/pe/cusco"]));
    expect(out.map((c) => c.pais)).toEqual(["mx", "pe"]);
    expect(out[0].cities.map((c) => c.ciudad)).toEqual(["oaxaca", "cdmx"]);
    expect(guidesIndexNonFreetourFirst(index, new Set(["/destinos/pe/cusco"])).map((c) => c.pais)).toEqual(["pe", "mx"]);
    expect(guidesIndexNonFreetourFirst(index, new Set())).toEqual(index);
  });
  it("REQ-11116: ciudades con otros proveedores = las del árbol con algún tour no FREETOUR (o viaje propio)", () => {
    const tree = destinationTree({ ...fx, tours: [tour(10, 1, { title: "A", reviews: 5, providerId: "tangol" }), tour(20, 2, { title: "B", reviews: 5, providerId: "freetour" })], trips: [], now: new Date("2026-12-05T12:00:00Z") });
    const set = citiesWithOtherProviders(tree);
    const all = tree.flatMap((c) => c.cities);
    for (const ci of all) expect(set.has(ci.href)).toBe([...ci.freeTours, ...ci.paidTours].some((t) => t.providerId === "tangol"));
    expect(set.size).toBe(1);
  });
});
