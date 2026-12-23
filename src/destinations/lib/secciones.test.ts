import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { destinationTree, findCity, type TourCardModel } from "./catalog";
import { fx, tour } from "../fixtures/destinos";
import { ciudadesPais, destacadasPais, otrasCiudades, separarCircuitos, variadas } from "./secciones";
import { SECCIONES_COPY, seccionesCopy } from "./secciones-copy";

vi.mock("@/components/i18n/LocalizedLink", () => ({ default: ({ href, children, ...p }: { href: string; children: unknown }) => createElement("a", { href, ...p }, children as never) }));
import { TourGrid } from "@/components/destinations/DestinationTourCard";

const card = (id: string, over: Partial<TourCardModel> = {}): TourCardModel => ({
  id, href: `/destinos/fr/paris/${id}`, title: id, provider: null, image: null, isFreeTour: false, price: 10, currency: "EUR", rating: null, reviews: 0, duration: null,
  kind: "paid", updatedAt: "2026-12-01", providerId: "extime", ...over,
});
const ids = (xs: TourCardModel[]) => xs.map((x) => x.id);

describe("REQ-11735: la ciudad abre con lo que se hace ahí", () => {
  it("REQ-11735: los circuitos de varios días salen de la lista de tours y no se pierde ninguno", () => {
    const xs = [card("c1", { formato: "circuito" }), card("t1", { formato: "tour" }), card("s/f"), card("c2", { formato: "circuito" })];
    const { tours, circuitos } = separarCircuitos(xs);
    expect(ids(circuitos)).toEqual(["c1", "c2"]);
    expect([...ids(tours), ...ids(circuitos)].sort()).toEqual(ids(xs).sort());
  });
  it("REQ-11735: se alternan los tipos de experiencia y la excursión de un día va al final de cada vuelta", () => {
    const xs = [card("e1", { formato: "excursion-dia" }), card("e2", { formato: "excursion-dia" }), card("t1", { formato: "tour" }), card("t2", { formato: "tour" }), card("b1", { formato: "entradas" })];
    expect(ids(variadas(xs))).toEqual(["t1", "b1", "e1", "t2", "e2"]);
  });
  it("REQ-11735 + REQ-11116: primero los proveedores que no son FREETOUR", () => {
    const xs = [card("a", { formato: "tour" }), card("b", { formato: "tour" }), card("f", { formato: "caminata", providerId: "freetour" })];
    expect(ids(variadas(xs))).toEqual(["a", "b", "f"]);
  });
  it("REQ-11735: con límite se ven 12 y las demás siguen en el HTML, con su enlace, tras «Ver más»", () => {
    const h = renderToStaticMarkup(createElement(TourGrid, { tours: Array.from({ length: 15 }, (_, i) => card(`t${i}`)), limit: 12 }));
    const [antes, despues] = h.split("<details");
    expect(antes.match(/href="/g)).toHaveLength(12);
    expect(despues.match(/href="/g)).toHaveLength(3);
    expect(despues).toContain("Ver más (3)");
  });
  it("REQ-11735: sin límite, o con 12 o menos, no hay «Ver más»", () => {
    const xs = Array.from({ length: 12 }, (_, i) => card(`t${i}`));
    expect(renderToStaticMarkup(createElement(TourGrid, { tours: xs, limit: 12 }))).not.toContain("<details");
    expect(renderToStaticMarkup(createElement(TourGrid, { tours: [...xs, card("x")] }))).not.toContain("<details");
  });
  it("REQ-11735: en la página, tours → circuitos → free tours", () => {
    const src = readFileSync("src/app/destinos/[pais]/[ciudad]/page.tsx", "utf8");
    const at = ['id="tours"', 'id="circuitos"', 'id="free-tours"'].map((s) => src.indexOf(s));
    expect(at[0]).toBeGreaterThan(0);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });
});

describe("REQ-11736: el país con ciudades en foto y experiencias", () => {
  const now = new Date("2026-11-05T12:00:00Z");
  const foto = "https://img/x.jpg";
  const tours = [
    tour(10, 1, { title: "Free centro", reviews: 2400, image: foto }),
    tour(10, 1, { title: "Lucha libre", price: 40, reviews: 50, providerId: "tangol", image: foto }),
    tour(10, 1, { title: "Teotihuacán", price: 60, reviews: 20, providerId: "tangol", image: foto }),
    tour(11, 1, { title: "Monte Albán", price: 30, reviews: 5, providerId: "tangol", image: foto }),
    tour(13, 1, { title: "Free Puebla", reviews: 9 }),
  ];
  const { country } = findCity(destinationTree({ ...fx, tours, trips: [], now }), "mx", "ciudad-de-mexico")!;

  it("REQ-11736: las principales llevan foto y ninguna ciudad se queda sin enlace", () => {
    const { principales, resto } = ciudadesPais(country, "es");
    expect(principales.map((c) => c.name)).toEqual(["Ciudad de México", "Oaxaca"]);
    expect(principales.every((c) => c.image)).toBe(true);
    expect([...principales, ...resto].map((c) => c.href).sort()).toEqual(country.cities.map((c) => c.href).sort());
    expect(principales[0].tours).toBe(3);
  });
  it("REQ-11960: la ciudad enlaza las otras ciudades indexables del país, con más experiencias primero y sin ella misma", () => {
    const pais = { ...country, cities: [["A", 1, true], ["B", 9, true], ["C", 5, true], ["D", 7, false]].map(([name, activeTours, indexed], id) => ({ ...country.cities[0], id, name, href: `/${name}`, activeTours, indexed })) } as typeof country;
    expect(otrasCiudades(pais, 0)).toEqual([{ href: "/B", label: "B" }, { href: "/C", label: "C" }]);
    expect(otrasCiudades(pais, 0, 1)).toHaveLength(1);
    // REQ-12200: gana la que tiene más experiencias con costo, aunque otra tenga más free tours.
    const conCosto = { ...pais, cities: pais.cities.map((c) => (c.name === "C" ? { ...c, paidTours: [...c.paidTours, card("x"), card("y")] } : c)) } as typeof country;
    expect(otrasCiudades(conCosto, 0)[0].label).toBe("C");
    expect(readFileSync("src/app/destinos/[pais]/[ciudad]/page.tsx", "utf8")).toContain("otrasCiudades(country, city.id)");
  });
  it("REQ-11736: las destacadas reparten entre ciudades, con costo primero y sin repetir", () => {
    expect(destacadasPais(country, 4).map((t) => t.title)).toEqual(["Lucha libre", "Monte Albán", "Teotihuacán", "Free Puebla"]);
  });
  it("REQ-11736: textos en los 6 idiomas", () => {
    expect(Object.keys(SECCIONES_COPY).sort()).toEqual(["de", "en", "es", "fr", "it", "pt"]);
    expect(seccionesCopy("es").masCiudades("Francia")).toBe("Más ciudades de Francia");
  });
});
