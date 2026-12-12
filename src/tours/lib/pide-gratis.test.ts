import { describe, it, expect } from "vitest";
import { pideGratis, conCostoPrimero } from "./orden-origen";

const of = (x: { p: string; price: number }) => ({ providerId: x.p, price: x.price });
const xs = [{ id: "t", p: "tangol", price: 40 }, { id: "fp", p: "freetour", price: 20 }, { id: "f", p: "freetour", price: 0 }];

describe("REQ-11248: es un orden, no un filtro; si el cliente pide un free tour, se le da primero", () => {
  it("REQ-11248: reconoce cuando el texto pide un free tour", () => {
    for (const q of ["free tour Roma", "freetour en Lima", "tours gratis en Madrid", "algo gratuito", "tour con propina", "Free walking tour Paris", "La Pieza Libre"]) expect(pideGratis(q), q).toBe(true);
    for (const q of ["tour Roma", "museo", "excursión a Toledo", "", null]) expect(pideGratis(q), String(q)).toBe(false);
  });
  it("REQ-11248: sin pedirlo, con costo primero; pidiéndolo, los free tours primero; nunca se quita nada", () => {
    expect(conCostoPrimero(xs, of).map((x) => x.id)).toEqual(["t", "fp", "f"]);
    expect(conCostoPrimero(xs, of, { gratisPrimero: true }).map((x) => x.id)).toEqual(["f", "t", "fp"]);
  });
  it("REQ-11248: un destino que solo tiene free tours los muestra todos", () => {
    const solo = [{ id: "a", p: "freetour", price: 0 }, { id: "b", p: "freetour", price: 0 }];
    expect(conCostoPrimero(solo, of).map((x) => x.id)).toEqual(["a", "b"]);
  });
});
