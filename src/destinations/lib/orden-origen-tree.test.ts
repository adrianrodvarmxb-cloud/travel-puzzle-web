import { describe, it, expect } from "vitest";
import { destinationTree, nonFreetourFirstTree } from "./catalog";
import { fx, tour } from "../fixtures/destinos";

const now = new Date("2026-12-05T12:00:00Z");
const tree = destinationTree({ ...fx, tours: [
  tour(10, 1, { title: "Centro FT", reviews: 900, providerId: "freetour" }),
  tour(10, 1, { title: "Coyoacán otro", reviews: 500, providerId: "bemyguest" }),
  tour(10, 1, { title: "Xochimilco FT", price: 25, reviews: 300, providerId: "freetour" }),
  tour(10, 1, { title: "Lucha libre", price: 30, reviews: 50, providerId: "tangol" }),
], trips: [], now });
const city = (t: typeof tree) => t.flatMap((c) => c.cities).find((c) => c.freeTours.length && c.paidTours.length)!;

describe("REQ-11116: listas de tours de cada ciudad con lo no FREETOUR primero (Regla A)", () => {
  it("REQ-11116: sin la bandera el árbol queda por reseñas", () => {
    expect(city(tree).freeTours.map((t) => t.title)).toEqual(["Centro FT", "Coyoacán otro"]);
  });
  it("REQ-11116: con la bandera, dentro de la ciudad y de cada lista (libre / de pago), primero lo no FREETOUR; nada se pierde", () => {
    const o = city(nonFreetourFirstTree(tree));
    expect(o.freeTours.map((t) => t.title)).toEqual(["Coyoacán otro", "Centro FT"]);
    expect(o.paidTours.map((t) => t.title)).toEqual(["Lucha libre", "Xochimilco FT"]);
    expect(city(tree).freeTours.map((t) => t.title)).toEqual(["Centro FT", "Coyoacán otro"]); // no muta la caché
  });
});
