// REQ-11758: los textos que leen Google y los asistentes de IA siguen la guía de venta ética del PO (22-12-2026).
import { describe, expect, it } from "vitest";
import type { CityNode, CountryNode } from "./catalog";
import { hubCopy } from "./hub-copy";
import { cityPage, destinosPage } from "./page-model";
import { hubTitle } from "@/seo/lib/titles";
import { catalogName, catalogTitle } from "@/tours/lib/catalog-name";
import { PRIMERA_PIEZA_EDITORIAL } from "./primera-pieza-copy";
import { llmsTxt } from "@/seo/lib/robots";

const PROHIBIDO = /\bgratis\b|gratuit|oferta|descuento|última oportunidad|últimos lugares|no te lo puedes perder|irresistible|garantizad|el mejor|los mejores|\bmiles de\b/i;
const textos = (v: unknown): string[] => typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(textos) : v && typeof v === "object" ? Object.values(v).flatMap(textos) : [];

describe("REQ-11758: textos con la guía de venta ética", () => {
  const es = hubCopy("es");
  const ciudad = [es.faq("Cusco", 3, 5), es.faq("Cusco", 0, 5), es.cityDescription(3, 5, "Cusco", "Perú"), es.mixedCityTitle("Cusco"), es.freeLead, es.freeSubtitle, es.destinosIntro, es.destinosDescription(null), es.countryIntro("Perú"), es.countryDescription("Cusco y Lima", true, "Perú")];
  it("REQ-11758: sin «gratis», urgencia, descuentos ni absolutos", () => {
    for (const t of textos([ciudad, PRIMERA_PIEZA_EDITORIAL, llmsTxt({ siteUrl: "https://t.mx", destinations: [] })])) expect(t, t).not.toMatch(PROHIBIDO);
  });
  it("REQ-11758: las preguntas no cuentan ceros y no prometen un plazo de cancelación común a todos los tours", () => {
    const faq = es.faq("Cusco", 0, 5);
    expect(faq.map((x) => x.a).join(" ")).not.toMatch(/\b0 free/);
    for (const l of ["es", "en", "pt", "fr", "it", "de"] as const) expect(hubCopy(l).faq("Cusco", 3, 5)[2].a).toMatch(/ficha|page|página|pagina|Seite/);
  });
  it("REQ-11758: el título de la ciudad pone primero lo que tiene costo y cabe en 60 caracteres con nombres comunes", () => {
    expect(es.mixedCityTitle("Cusco")).toBe("Tours en Cusco: excursiones y free tours | Travel Puzzle");
    expect(es.mixedCityTitle("Cusco").length).toBeLessThanOrEqual(60);
  });
  it("REQ-11758: una ciudad que solo tiene free tours no promete excursiones, en los 6 idiomas", () => {
    const ciudad = (paidTours: unknown[]) => ({ slug: "x", name: "Lima", href: "/destinos/pe/lima", indexed: true, freeTours: [T], paidTours, ownTrips: [], transportTrips: [] }) as unknown as CityNode;
    const T = { id: "1", title: "Centro", href: "/x", kind: "tour", isFreeTour: true };
    const pais = { slug: "pe", name: "Perú", href: "/destinos/pe", indexable: true, cities: [] } as unknown as CountryNode;
    for (const l of ["es", "en", "pt", "fr", "it", "de"] as const) {
      expect(cityPage(pais, ciudad([]), "https://t.mx", l).meta.title).toBe(hubCopy(l).freeToursCityTitle("Lima"));
      expect(cityPage(pais, ciudad([{ ...T, id: "2", isFreeTour: false }]), "https://t.mx", l).meta.title).toBe(hubCopy(l).mixedCityTitle("Lima"));
      expect(hubCopy(l).mixedCityTitle("Lima")).not.toMatch(/^free/i);
    }
  });
  it("REQ-11758: /destinos nombra en Google los países con más tours, y los títulos de los índices dicen qué hay y caben en 60", () => {
    const pais = (name: string, activeTours: number) => ({ slug: name, name, href: `/destinos/${name}`, indexable: true, cities: [{ activeTours, freeTours: [], paidTours: [], ownTrips: [], transportTrips: [] }] }) as unknown as CountryNode;
    const { meta, countries } = destinosPage([pais("Afganistán", 1), pais("Albania", 2), pais("Italia", 90), pais("Perú", 80), pais("Francia", 70), pais("España", 60), pais("México", 50)], "https://t.mx");
    expect(meta.description).toContain("Italia, Perú, Francia, España y México");
    expect(countries[0].name).toBe("Afganistán"); // en la página sigue el orden alfabético
    for (const l of ["es", "en", "pt", "fr", "it", "de"] as const) for (const t of [hubTitle(hubCopy(l).destinosTitle), catalogTitle(l)]) {
      expect(t.length, t).toBeLessThanOrEqual(60);
      expect(t.startsWith(hubCopy(l).destinos) || t.startsWith(catalogName(l)), t).toBe(true);
    }
  });
  it("REQ-11758: las fichas de FREETOUR conservan su título y su descripción (PO, 22-12-2026 08:26 UTC: «pero para fretour no»)", () => {
    expect(es.tourTitle("Centro de Lima", "Lima", true)).toBe("Centro de Lima – Free tour en Lima | Travel Puzzle");
    expect(es.tourDescription(true, "Lima", null).trim()).toBe("Free tour en Lima con un guía local.");
    expect(es.freeToursCityTitle("Lima")).toBe("Free tours en Lima: tú decides cuánto vale | Travel Puzzle");
  });
});
