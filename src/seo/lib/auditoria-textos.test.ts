// Auditoría de textos del 23-12-2026 (REQ-12243, 12245, 12246, 12247).
import { describe, expect, it } from "vitest";
import { ATRACCIONES } from "@/destinations/lib/atracciones-lista";
import { atraccionCopy, atraccionNombre, type AtraccionPagina } from "@/destinations/lib/atracciones";
import { hubCopy } from "@/destinations/lib/hub-copy";
import { ISO_COUNTRY_NAMES } from "@/destinations/lib/ids";
import { regionDescription, type Region } from "@/destinations/lib/regiones";
import { tituloPais } from "@/destinations/lib/titulo-pais";
import { faqTopics } from "@/help/lib/faq";
import { tituloSinGratuito } from "@/tours/lib/titulo-free-tour";
import { descripcionGuardada } from "./descripcion-propia";

const de = (slug: string) => ATRACCIONES.find((a) => a.slug === slug)!;
const pagina = (slug: string) => ({ atraccion: de(slug), tours: [1, 2, 3] }) as unknown as AtraccionPagina;

describe("REQ-12243: sin «tour gratis» en la ayuda", () => {
  it("REQ-12243: ningún idioma llama «gratis» a los free tours", () => {
    const todo = JSON.stringify(["es", "en", "pt", "fr", "it", "de"].map((l) => faqTopics(l)));
    expect(todo).not.toMatch(/tours gratuit|tour gratuit|kostenlose touren/i);
  });
});

describe("REQ-12245: una descripción guardada fuera de la guía no se pinta", () => {
  it.each(["Un viaje increíble por Perú.", "An amazing walk.", "Um passeio incrível.", "Une visite incroyable.", "Un tour incredibile.", "Eine unglaubliche Tour."])("REQ-12245: descarta «%s»", (text) => {
    expect(descripcionGuardada({ text })).toBeNull();
  });
  it("REQ-12245: la que cumple se queda", () => {
    expect(descripcionGuardada({ text: "Recorre Cusco a pie con un guía local." })).toBe("Recorre Cusco a pie con un guía local.");
  });
});

describe("REQ-12246: atracciones en los 6 idiomas", () => {
  it("REQ-12246: la Torre Eiffel se llama por su nombre en cada idioma", () => {
    expect(["es", "en", "pt", "fr", "it", "de"].map((l) => atraccionNombre(de("torre-eiffel"), l))).toEqual(["Torre Eiffel", "Eiffel Tower", "Torre Eiffel", "Tour Eiffel", "Torre Eiffel", "Eiffelturm"]);
  });
  it("REQ-12246: sin «¿Quieres conocer Torre Eiffel?» y con Sie en alemán", () => {
    expect(atraccionCopy(pagina("torre-eiffel"), "es", "París").intro).toMatch(/^Torre Eiffel: compara 3 tours/);
    expect(atraccionCopy(pagina("torre-eiffel"), "de", "Paris").intro).toContain("hilft Ihnen");
  });
});

describe("REQ-12247: gramática de países, free tour y México", () => {
  it.each([["fr", "Espagne et France"], ["it", "Spagna e Francia"], ["pt", "Espanha e França"], ["de", "Schweiz und Türkei"]])("REQ-12247: destinos en %s sin preposición ante la lista de países", (lang, where) => {
    expect(hubCopy(lang).destinosDescription(where)).toContain(`: ${where}`);
  });
  it("REQ-12247: la ciudad del país sin «de Espagne» ni «de China»", () => {
    expect(hubCopy("fr").countryIntro("Espagne")).toMatch(/^Espagne : villes/);
    expect(hubCopy("pt").countryDescription("Pequim", false, "China")).toContain("(China)");
  });
  it("REQ-12247: regiones con los países entre paréntesis", () => {
    const r = { h1: { es: "Asia", fr: "Asie" } } as unknown as Region;
    expect(regionDescription(r, "fr", "Japon et Chine")).toContain("(Japon et Chine)");
    expect(regionDescription(r, "es", "Japón y China")).toContain("en Japón y China");
  });
  it("REQ-12247: China con su nombre corto", () => expect(ISO_COUNTRY_NAMES.CN.pt).toBe("China"));
  it.each([
    ["Visita guiada gratuita y auténtica en Tirana", "Free tour auténtico en Tirana"],
    ["Visita guiada gratuita y exclusiva en Tirana", "Free tour exclusivo en Tirana"],
    ["Visita guiada gratuita y privada en Tirana", "Free tour privado en Tirana"],
    ["Visite guidée gratuite et privée à Tirana", "Free tour privé à Tirana"],
    ["Visita guiada gratuita y degustación en Tirana", "Free tour y degustación en Tirana"],
  ])("REQ-12247: %s", (de_, a) => expect(tituloSinGratuito(de_)).toBe(a));
  it("REQ-12247: /destinos/mx dice el valor primero", () => {
    expect(tituloPais({ iso2: "MX", name: "México", cities: [] } as never, "es")).toBe("Tours en México: excursiones y free tours | Travel Puzzle");
  });
});
