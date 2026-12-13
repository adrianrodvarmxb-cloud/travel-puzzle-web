import { describe, it, expect } from "vitest";
import { suggestTours } from "./suggest";
import { normalize, type CatalogEntry } from "@/catalog/lib/query";

const e = (id: string, reviews: number, providerId?: string): CatalogEntry => ({
  id, cityId: 1, countryId: 1, categoryId: 1, price: 0, rating: null, reviews, durationMinutes: null, createdAt: 0, updatedAt: 0, text: normalize(`centro ${id}`), providerId,
});
const xs = [e("f1", 900, "freetour"), e("f2", 800), e("a", 500, "tangol"), e("f3", 400, "freetour"), e("b", 100, "bigbus")];

describe("REQ-11116: el autocompletado del buscador también pone primero lo no FREETOUR", () => {
  it("REQ-11116: apagada, por reseñas como siempre", () => {
    expect(suggestTours(xs, "centro", false, 3).ids).toEqual(["f1", "f2", "a"]);
  });
  it("REQ-11116: encendida, no FREETOUR primero (misma ciudad y categoría) antes de recortar", () => {
    expect(suggestTours(xs, "centro", false, 3, true).ids).toEqual(["a", "b", "f1"]);
    expect(suggestTours(xs, "centro", false, 3, true).total).toBe(5);
  });
  it("REQ-11218: con tours de varias ciudades, lo con costo de otros proveedores sale antes que los free tours de otra ciudad", () => {
    const ys: CatalogEntry[] = [{ ...e("f1", 900, "freetour"), cityId: 9 }, { ...e("t", 10, "tangol"), cityId: 2, price: 40 }];
    expect(suggestTours(ys, "centro", false, 1, true).ids).toEqual(["t"]);
  });
});
