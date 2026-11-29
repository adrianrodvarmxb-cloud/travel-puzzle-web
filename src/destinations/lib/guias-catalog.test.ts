// REQ-10963: «ciudad con página» para las guías se define por el catálogo, no por el sitemap. npx vitest run src/destinations/lib/guias-catalog.test.ts
import { describe, expect, it } from "vitest";
import { calendarCities, cityPagesFromTree, citiesByTours, parseCityPages } from "./guias-catalog";

const tree = [
  { slug: "es", cities: [
    { slug: "barcelona", href: "/destinos/es/barcelona", activeTours: 110, indexed: false },
    { slug: "sevilla", href: "/destinos/es/sevilla", activeTours: 119, indexed: false },
    { slug: "nerja", href: "/destinos/es/nerja", activeTours: 0, indexed: false },
  ] },
  { slug: "fr", cities: [{ slug: "paris", href: "/destinos/fr/paris", activeTours: 95, indexed: true }] },
];

describe("REQ-10963: ciudades con página según el catálogo", () => {
  it("REQ-10963: una ciudad con ≥1 tour activo tiene página aunque esté en noindex (solo FREETOUR y sin guía); sin tours no la tiene", () => {
    const pages = cityPagesFromTree(tree);
    expect(pages.map((p) => p.key)).toEqual(["es/barcelona", "es/sevilla", "fr/paris"]);
    expect(pages.find((p) => p.key === "es/barcelona")).toEqual({ key: "es/barcelona", path: "/destinos/es/barcelona", tours: 110, indexed: false });
    expect(pages.some((p) => p.key === "es/nerja")).toBe(false);
  });

  it("REQ-10963: el orden por experiencias usa los tours activos del catálogo (las fichas de FREETOUR no están en el sitemap)", () => {
    expect(citiesByTours(cityPagesFromTree(tree))).toEqual(["es/sevilla", "es/barcelona", "fr/paris"]);
  });

  it("REQ-10963: las ciudades del calendario del blog van primero, en su orden, sin repetir y sin las entradas que no son una ciudad", () => {
    const cal = [
      { id: "EU-01", catalog: "/tours?search=Europa" },
      { id: "EU-02", catalog: "/destinos/es/sevilla" },
      { id: "FT-EU-02", catalog: "/destinos/es/madrid" },
      { id: "EU-06", catalog: "/destinos/es/madrid" },
      { id: "EU-09", catalog: "/destinos/es/barcelona" },
      { id: "X", catalog: "/destinos/es" },
    ];
    expect(calendarCities(cal)).toEqual(["es/sevilla", "es/madrid", "es/barcelona"]);
  });

  it("REQ-10963: la respuesta del sitio se valida fila por fila; una fila mala se descarta y no tumba la lista", () => {
    const ok = parseCityPages([{ key: "es/barcelona", path: "/destinos/es/barcelona", tours: 110, indexed: false }, { key: 7 }, "x", { key: "fr/paris", path: "/destinos/fr/paris", tours: 95, indexed: true }]);
    expect(ok.map((p) => p.key)).toEqual(["es/barcelona", "fr/paris"]);
    expect(parseCityPages(null)).toEqual([]);
    expect(parseCityPages({ nope: 1 })).toEqual([]);
  });
});
