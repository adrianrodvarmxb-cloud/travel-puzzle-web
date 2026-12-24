import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { fx, tour } from "@/destinations/fixtures/destinos";
import { atracciones, atraccionesDelTour, lugaresDeLaFicha } from "@/destinations/lib/atracciones";
import { destinationTree } from "@/destinations/lib/catalog";
import { AtraccionesNav } from "./AtraccionesNav";

const tours = [1, 2, 3].flatMap(() => ["Coyoacán", "Chapultepec"].map((title) => tour(10, 1, { title })));
const viaje = { id: "v1", slug: "coyoacan-en-privado", title: "Coyoacán en privado", image: null, countries: ["MX"], cities: ["Ciudad de Mexico"], priceLabel: null, updatedAt: "2026-12-01T00:00:00Z" };
const arbol = destinationTree({ countries: fx.countries, cities: fx.cities, tours, trips: [viaje], now: new Date("2026-12-22T00:00:00Z") });
const CDMX = { pais: "mx", ciudad: "ciudad-de-mexico" };
const lugares = atracciones(arbol, CDMX);
const pinta = (p: Partial<Parameters<typeof AtraccionesNav>[0]> = {}) => renderToStaticMarkup(createElement(AtraccionesNav, { lugares, lang: "es", ...p }));

describe("REQ-11731: enlaces entre atracciones, guía y ciudad", () => {
  it("REQ-11731: enlaza cada atracción y la guía de la ciudad", () => {
    const html = pinta({ guias: [{ href: "/destinos/mx/ciudad-de-mexico#guia", label: "Guía de Ciudad de México" }] });
    for (const h of ["/coyoacan", "/chapultepec", "#guia"]) expect(html).toContain(`href="/destinos/mx/ciudad-de-mexico${h}"`);
    expect(html).toContain("Guía de Ciudad de México");
    expect(html.match(/<nav/g)).toHaveLength(2); // REQ-11956: guía y atracciones, cada una en su renglón
  });

  it("REQ-11731: sin guía no la menciona; sin atracciones ni guía no pinta nada", () => {
    expect(pinta()).not.toContain("Guía");
    expect(pinta({ lugares: [] })).toBe("");
  });

  it("REQ-11731: la ficha de un viaje enlaza solo a las atracciones que visita, igual que la de un tour", () => {
    const slugs = (t: Parameters<typeof atraccionesDelTour>[2]) => atraccionesDelTour(arbol, CDMX, t).map((a) => a.atraccion.slug);
    expect(slugs({ id: "v1", kind: "own" })).toEqual(["coyoacan"]);
    expect(slugs({ id: "otro", kind: "own" })).toEqual([]);
  });

  it("REQ-11961: la ficha enlaza primero los lugares que visita y después los demás de su ciudad, sin repetir", () => {
    const slugs = (id: string, n?: number) => lugaresDeLaFicha(arbol, CDMX, { id, kind: "own" }, n).map((a) => a.atraccion.slug);
    const todas = lugares.map((a) => a.atraccion.slug);
    expect(slugs("v1")[0]).toBe("coyoacan");
    expect([...slugs("v1")].sort()).toEqual([...todas].sort());
    expect(slugs("otro", 1)).toHaveLength(1);
  });
});
