import { describe, it, expect } from "vitest";
import { emptyStateCarousel } from "./empty-carousel";

const card = (key: string, free: boolean) => ({ key, price: { text: free ? "Free tour" : "Desde 20 €", free } });

describe("REQ-11142: carrusel de /arma-tu-viaje sin reserva, 60 % pago / 40 % free", () => {
  it("REQ-11142: de 10 lugares, 6 de pago y 4 free; los de pago primero", () => {
    const paid = Array.from({ length: 8 }, (_, i) => card(`p${i}`, false));
    const free = Array.from({ length: 8 }, (_, i) => card(`f${i}`, true));
    const out = emptyStateCarousel([...free, ...paid], 10);
    expect(out.filter((c) => !c.price.free)).toHaveLength(6);
    expect(out.filter((c) => c.price.free)).toHaveLength(4);
    expect(out.slice(0, 6).every((c) => !c.price.free)).toBe(true);
  });
  it("REQ-11142: si falta de un tipo, se completa con el otro; sin precio cuenta como pago", () => {
    const out = emptyStateCarousel([card("f1", true), card("f2", true), { key: "x", price: null }], 10);
    expect(out.map((c) => c.key)).toEqual(["x", "f1", "f2"]);
  });
});
