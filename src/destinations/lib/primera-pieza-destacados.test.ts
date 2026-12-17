import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { destinationTree } from "./catalog";
import { fx, tour } from "../fixtures/destinos";
import { primeraPiezaPage } from "./page-model";

// REQ-088 (hallazgo de la revisión de diseño del 17-12-2026): /la-primera-pieza medía 274,000 px en el celular
// (6 tarjetas × 93 países en orden alfabético, empezando por Kabul). Se resuelve como los referentes (Civitatis, GYG):
// destacados arriba y un índice de países con su conteo.
const site = "https://travelpuzzle.com.mx";
const now = new Date("2026-11-05T12:00:00Z");
const tours = [
  tour(10, 1, { title: "CDMX 1", reviews: 900 }), tour(10, 1, { title: "CDMX 2", reviews: 50 }),
  tour(11, 1, { title: "Oaxaca", reviews: 40 }), tour(11, 1, { title: "Oaxaca 2", reviews: 30 }),
  tour(20, 2, { title: "Cusco", reviews: 700 }), tour(20, 2, { title: "Cusco 2", reviews: 600 }), tour(20, 2, { title: "Cusco 3", reviews: 650 }),
].map((t) => ({ ...t, providerId: "freetour" }));
const tree = destinationTree({ ...fx, tours, trips: [], now });

describe("REQ-088: La Primera Pieza con destacados e índice de países", () => {
  it("REQ-088: los destacados son los free tours con más reseñas de todos los países, hasta el tope", () => {
    const p = primeraPiezaPage(tree, site, 6, 3);
    expect(p.destacados.map((t) => t.title)).toEqual(["CDMX 1", "Cusco", "Cusco 3"]);
  });
  it("REQ-088: el índice lista cada país con su total, de más a menos free tours", () => {
    const p = primeraPiezaPage(tree, site);
    expect(p.paises.map((x) => [x.country, x.total])).toEqual([["México", 4], ["Perú", 3]]);
    expect(p.paises.every((x) => x.href.startsWith("/destinos/"))).toBe(true);
  });
  it("REQ-088: el ItemList de Google lista los destacados", () => {
    const p = primeraPiezaPage(tree, site, 6, 3);
    const list = p.jsonLd.find((x) => (x as { "@type": string })["@type"] === "ItemList") as { itemListElement: { name: string }[] };
    expect(list.itemListElement.map((i) => i.name)).toEqual(["CDMX 1", "Cusco", "Cusco 3"]);
  });
  it("REQ-088: la página pinta destacados e índice; la lista por país queda oculta de forma reversible", () => {
    const src = readFileSync("src/app/la-primera-pieza/page.tsx", "utf8");
    expect(src).toMatch(/p\.destacados/);
    expect(src).toMatch(/p\.paises/);
    expect(src).toMatch(/PRIMERA_PIEZA_GRUPOS_VISIBLE = false/);
  });
});
