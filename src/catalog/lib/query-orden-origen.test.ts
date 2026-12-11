import { describe, it, expect } from "vitest";
import { normalize, toEntry, queryCatalog, CATALOG_SHAPE, type CatalogEntry } from "./query";

const e = (id: string, o: Partial<CatalogEntry> = {}): CatalogEntry => ({
  id, cityId: 1, countryId: 1, categoryId: 1, price: 0, rating: null, reviews: 0, durationMinutes: null,
  createdAt: 0, updatedAt: 0, text: normalize(id), ...o,
});
// Por reseñas: f1 (FREETOUR) 900 > a (Tangol) 500 > f2 (sin proveedor) 300 > b (Big Bus) 100, todos en la misma ciudad.
const mix = [e("f1", { reviews: 900, providerId: "freetour" }), e("a", { reviews: 500, providerId: "tangol" }), e("f2", { reviews: 300 }), e("b", { reviews: 100, providerId: "bigbus" })];

describe("REQ-11116: /tours y búsqueda ordenan primero lo no FREETOUR (ORDEN_NO_FREETOUR_PRIMERO)", () => {
  it("REQ-11116: el índice guarda providerId (y la firma de caché cambia con él)", () => {
    expect(toEntry({ id: "x", cityId: 1, countryId: 1, providerId: "tangol" }, "es").providerId).toBe("tangol");
    expect(CATALOG_SHAPE).toContain("providerId");
  });
  it("REQ-11116: apagada, el orden de siempre (más reseñas)", () => {
    expect(queryCatalog(mix, {}, { sortBy: "reviewsNumber", sortOrder: "desc" }).ids).toEqual(["f1", "a", "f2", "b"]);
  });
  it("REQ-11116: encendida, con el orden por omisión: no FREETOUR primero, estable, y antes de paginar", () => {
    const f = { nonFreetourFirst: true };
    expect(queryCatalog(mix, f, { sortBy: "reviewsNumber", sortOrder: "desc" }).ids).toEqual(["a", "b", "f1", "f2"]);
    expect(queryCatalog(mix, f, { sortBy: "reviewsNumber", sortOrder: "desc", limit: 2, page: 1 }).ids).toEqual(["a", "b"]);
  });
  it("REQ-11116: encendida, con relevancia de búsqueda también", () => {
    const r = queryCatalog(mix, { nonFreetourFirst: true, ranked: ["f2", "f1", "b", "a"] }, { sortBy: "relevance", sortOrder: "desc" });
    expect(r.ids).toEqual(["b", "a", "f2", "f1"]);
  });
  it("REQ-11218: en todo el listado (reemplaza «solo dentro de cada ciudad y categoría» de REQ-11116): lo con costo de otros proveedores antes que FREETOUR de cualquier ciudad, y los free tours al final", () => {
    const xs = [e("f1", { reviews: 900, providerId: "freetour", cityId: 1 }), e("p1", { reviews: 800, providerId: "freetour", cityId: 2, price: 25 }), e("a", { reviews: 500, providerId: "tangol", cityId: 1, price: 40 }), e("p2", { reviews: 400, providerId: "freetour", cityId: 2 })];
    expect(queryCatalog(xs, { nonFreetourFirst: true }, { sortBy: "reviewsNumber", sortOrder: "desc" }).ids).toEqual(["a", "p1", "f1", "p2"]);
    const ys = [e("f1", { reviews: 900, providerId: "freetour", price: 0 }), e("x", { reviews: 500, providerId: "tangol", price: 30 })];
    expect(queryCatalog(ys, { nonFreetourFirst: true }, { sortBy: "reviewsNumber", sortOrder: "desc" }).ids).toEqual(["x", "f1"]);
    const zs = [e("f9", { reviews: 900, providerId: "freetour", cityId: 7 }), e("t", { reviews: 1, providerId: "tangol", cityId: 3, price: 50 })];
    expect(queryCatalog(zs, { nonFreetourFirst: true }, { sortBy: "reviewsNumber", sortOrder: "desc", limit: 1 }).ids).toEqual(["t"]);
  });
  it("REQ-11116: si el cliente elige precio, calificación o duración, manda su orden", () => {
    const xs = mix.map((x, i) => ({ ...x, price: [10, 40, 20, 30][i] }));
    expect(queryCatalog(xs, { nonFreetourFirst: true }, { sortBy: "price", sortOrder: "asc" }).ids).toEqual(["f1", "f2", "b", "a"]);
  });
});
