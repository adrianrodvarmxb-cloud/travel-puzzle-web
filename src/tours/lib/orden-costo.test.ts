import { describe, it, expect } from "vitest";
import { prioridadCosto, conCostoPrimero } from "./orden-origen";

type X = { id: string; providerId?: string | null; kind?: string; price?: number | null; free?: boolean };
const x = (id: string, providerId: string | null, price: number | null = 10, kind = "tour"): X => ({ id, providerId, price, kind });
const of = (v: X) => ({ providerId: v.providerId, kind: v.kind, price: v.price, free: v.free });

describe("REQ-11218: experiencias con costo primero y free tours después, en todo el catálogo", () => {
  it("REQ-11218: prioridad 0 = otro proveedor o viaje propio, 1 = FREETOUR con costo, 2 = FREETOUR gratis o sin precio", () => {
    expect(prioridadCosto({ providerId: "tangol", price: 43 })).toBe(0);
    expect(prioridadCosto({ kind: "own" })).toBe(0);
    expect(prioridadCosto({ providerId: "freetour", price: 29 })).toBe(1);
    expect(prioridadCosto({ providerId: "freetour", price: 0 })).toBe(2);
    expect(prioridadCosto({ providerId: null, price: 0 })).toBe(2);
    expect(prioridadCosto({ providerId: "freetour" })).toBe(2);
    expect(prioridadCosto({ providerId: "freetour", price: 29, free: true })).toBe(2);
  });
  it("REQ-11218: sin agrupar por ciudad, toda experiencia con costo de otro proveedor va antes que cualquier free tour, con orden estable", () => {
    // Igual que /api/tours en producción el 11-12-2026: FREETOUR de otras ciudades intercalados antes que Tangol.
    const xs = [x("t1", "tangol"), x("f1", "freetour", 0), x("fp1", "freetour", 29), x("f2", null, 0), x("t2", "tangol"), x("v", null, null, "own"), x("fp2", "freetour", 123)];
    expect(conCostoPrimero(xs, of).map((v) => v.id)).toEqual(["t1", "t2", "v", "fp1", "fp2", "f1", "f2"]);
  });
  it("REQ-11218: no muta la lista que recibe y una lista sin FREETOUR queda igual", () => {
    const xs = [x("a", "tangol"), x("b", "bigbus")];
    const copia = [...xs];
    expect(conCostoPrimero(xs, of)).toEqual(copia);
    expect(xs).toEqual(copia);
  });
});
