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

describe("REQ-11145: el carrusel de /arma-tu-viaje sin reserva pone primero lo que no es FREETOUR (Regla A, REQ-11116)", () => {
  const c = (key: string, free: boolean, providerId: string | null) => ({ key, providerId, price: { text: "", free } });
  it("REQ-11145: con la regla encendida, en cada lado (pago y free) los no FREETOUR van primero y FREETOUR sigue publicado", () => {
    const cards = [c("ftp1", false, "freetour"), c("tg1", false, "tangol"), c("ftf1", true, "freetour"), c("ow1", false, null), c("tgf", true, "tangol")];
    const out = emptyStateCarousel(cards, 10, { orden: true });
    expect(out.map((x) => x.key)).toEqual(["tg1", "ftp1", "ow1", "tgf", "ftf1"]);
  });
  it("REQ-11145: con la regla apagada, el orden queda igual que antes", () => {
    const cards = [c("ftp1", false, "freetour"), c("tg1", false, "tangol")];
    expect(emptyStateCarousel(cards, 10).map((x) => x.key)).toEqual(["ftp1", "tg1"]);
  });
});
