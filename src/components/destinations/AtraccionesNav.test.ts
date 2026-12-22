import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { fx, tour } from "@/destinations/fixtures/destinos";
import { atracciones } from "@/destinations/lib/atracciones";
import { destinationTree } from "@/destinations/lib/catalog";
import { AtraccionesNav } from "./AtraccionesNav";

const tours = [1, 2, 3].flatMap(() => ["Coyoacán", "Chapultepec"].map((title) => tour(10, 1, { title })));
const lugares = atracciones(destinationTree({ countries: fx.countries, cities: fx.cities, tours, trips: [], now: new Date("2026-12-22T00:00:00Z") }), { pais: "mx", ciudad: "ciudad-de-mexico" });
const pinta = (p: Partial<Parameters<typeof AtraccionesNav>[0]> = {}) => renderToStaticMarkup(createElement(AtraccionesNav, { lugares, lang: "es", ciudad: "Ciudad de México", ...p }));

describe("REQ-11731: enlaces entre atracciones, guía y ciudad", () => {
  it("REQ-11731: enlaza cada atracción y la guía de la ciudad", () => {
    const html = pinta({ guia: { href: "/destinos/mx/ciudad-de-mexico#guia", label: "Guía de Ciudad de México" } });
    for (const h of ["/coyoacan", "/chapultepec", "#guia"]) expect(html).toContain(`href="/destinos/mx/ciudad-de-mexico${h}"`);
    expect(html).toContain("Guía de Ciudad de México");
  });

  it("REQ-11731: sin guía no la menciona; sin atracciones ni guía no pinta nada", () => {
    expect(pinta()).not.toContain("Guía");
    expect(pinta({ lugares: [] })).toBe("");
  });
});
