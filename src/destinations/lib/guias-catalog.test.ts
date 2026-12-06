// REQ-10963: «ciudad con página» para las guías se define por el catálogo, no por el sitemap. npx vitest run src/destinations/lib/guias-catalog.test.ts
import { describe, expect, it } from "vitest";
import { calendarCities, cityPagesFromTree, citiesByTours, parseCityPages } from "./guias-catalog";
import { pendingPriorityCities, priorityProblem } from "./guias-catalog";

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
    expect(pages.find((p) => p.key === "es/barcelona")).toEqual({ key: "es/barcelona", path: "/destinos/es/barcelona", tours: 110, indexed: false, providerIds: [] /* REQ-10965: campo nuevo; los cuatro de REQ-10963 siguen igual */ });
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

// REQ-10965 (PO, 30-11-2026): providerIds por ciudad (solo para el agente de guías) y prioridad a ciudades con
// proveedores distintos de FREETOUR. npx vitest run src/destinations/lib/guias-catalog.test.ts
import { cityProviderIds, prioritizeOtherProviders } from "./guias-catalog";

const treeConProveedores = [
  { slug: "ar", cities: [
    { slug: "rosario", href: "/destinos/ar/rosario", activeTours: 12, indexed: true,
      freeTours: [{ providerId: "freetour" }], paidTours: [{ providerId: "tangol" }, { providerId: "tangol" }, { providerId: undefined }], transportTrips: [] },
  ] },
  { slug: "es", cities: [
    { slug: "sevilla", href: "/destinos/es/sevilla", activeTours: 119, indexed: false, freeTours: [{ providerId: "freetour" }, {}], paidTours: [{ providerId: "" }], transportTrips: [] },
  ] },
  { slug: "gb", cities: [
    { slug: "londres", href: "/destinos/gb/londres", activeTours: 30, indexed: true, freeTours: [{ providerId: "freetour" }], paidTours: [], transportTrips: [{ providerId: "bigbus" }] },
  ] },
];

describe("REQ-10965: proveedores distintos de FREETOUR por ciudad, solo para el agente de guías", () => {
  it("REQ-10965: providerIds trae los proveedores distintos de «freetour» sin repetir; sin providerId cuenta como freetour; los campos actuales no cambian", () => {
    const pages = cityPagesFromTree(treeConProveedores);
    expect(pages.find((p) => p.key === "ar/rosario")).toEqual({ key: "ar/rosario", path: "/destinos/ar/rosario", tours: 12, indexed: true, providerIds: ["tangol"] });
    expect(pages.find((p) => p.key === "es/sevilla")?.providerIds).toEqual([]);
    expect(pages.find((p) => p.key === "gb/londres")?.providerIds).toEqual(["bigbus"]);
    // Un árbol sin listas de tours (forma anterior) sigue funcionando: sin proveedores.
    expect(cityPagesFromTree(tree).map((p) => p.providerIds)).toEqual([[], [], []]);
    expect(cityProviderIds({ paidTours: [{ providerId: "tangol" }, { providerId: "bigbus" }, { providerId: "tangol" }] })).toEqual(["bigbus", "tangol"]);
  });

  it("REQ-10965: parseCityPages conserva key, path, tours e indexed y acepta providerIds (sin el campo o mal formado → lista vacía)", () => {
    const ok = parseCityPages([
      { key: "ar/rosario", path: "/destinos/ar/rosario", tours: 12, indexed: true, providerIds: ["tangol", "freetour", 7, "Mal Id"] },
      { key: "es/sevilla", path: "/destinos/es/sevilla", tours: 119, indexed: false },
      { key: "fr/paris", path: "/destinos/fr/paris", tours: 95, indexed: true, providerIds: "tangol" },
    ]);
    expect(ok).toEqual([
      { key: "ar/rosario", path: "/destinos/ar/rosario", tours: 12, indexed: true, providerIds: ["tangol"] },
      { key: "es/sevilla", path: "/destinos/es/sevilla", tours: 119, indexed: false, providerIds: [] },
      { key: "fr/paris", path: "/destinos/fr/paris", tours: 95, indexed: true, providerIds: [] },
    ]);
  });

  it("REQ-10965: una ciudad con proveedor distinto de FREETOUR va antes; una ciudad solo FREETOUR no pasa a primero; dentro de cada grupo el orden es el mismo", () => {
    const pages = parseCityPages([
      { key: "es/sevilla", path: "/destinos/es/sevilla", tours: 119, indexed: false, providerIds: [] },
      { key: "ar/rosario", path: "/destinos/ar/rosario", tours: 12, indexed: true, providerIds: ["tangol"] },
      { key: "gb/londres", path: "/destinos/gb/londres", tours: 30, indexed: true, providerIds: ["bigbus"] },
      { key: "fr/paris", path: "/destinos/fr/paris", tours: 95, indexed: true, providerIds: [] },
    ]);
    const orden = ["es/sevilla", "fr/paris", "gb/londres", "cn/pekin", "ar/rosario"];
    expect(prioritizeOtherProviders(orden, pages)).toEqual(["gb/londres", "ar/rosario", "es/sevilla", "fr/paris", "cn/pekin"]);
    // Sin proveedores distintos de FREETOUR en ninguna ciudad, el orden no cambia.
    expect(prioritizeOtherProviders(orden, pages.map((p) => ({ ...p, providerIds: [] })))).toEqual(orden);
  });
});

describe("REQ-11115: misma regla de prioridad para el agente y el validador", () => {
  const pages = [
    { key: "ar/rosario", path: "/destinos/ar/rosario", tours: 12, indexed: true, providerIds: ["tangol"] },
    { key: "ar/tigre", path: "/destinos/ar/tigre", tours: 3, indexed: false, providerIds: ["tangol"] },
    { key: "es/sevilla", path: "/destinos/es/sevilla", tours: 119, indexed: false, providerIds: [] },
  ];
  it("REQ-11115: pendientes = ciudades con proveedores distintos de FREETOUR sin guía y fuera de la entrada, en el orden del catálogo", () => {
    expect(pendingPriorityCities(pages, new Set())).toEqual(["ar/rosario", "ar/tigre"]);
    expect(pendingPriorityCities(pages, new Set(["ar/rosario"]))).toEqual(["ar/tigre"]);
    expect(pendingPriorityCities(pages.map((p) => ({ ...p, providerIds: [] })), new Set())).toEqual([]);
  });
  it("REQ-11115: una ciudad sin proveedores distintos de FREETOUR tiene problema si hay pendientes; una con ellos nunca", () => {
    expect(priorityProblem("es/sevilla", pages, new Set())).toMatch(/ar\/rosario, ar\/tigre/);
    expect(priorityProblem("es/sevilla", pages, new Set(["ar/rosario", "ar/tigre"]))).toBeNull();
    expect(priorityProblem("ar/tigre", pages, new Set())).toBeNull();
  });
  it("REQ-11115: el orden del agente (prioritizeOtherProviders) pone primero justo las que el validador exige", () => {
    const orden = prioritizeOtherProviders(["es/sevilla", "ar/tigre", "ar/rosario"], pages);
    expect(orden.slice(0, 2).sort()).toEqual(pendingPriorityCities(pages, new Set()).sort());
  });
});
