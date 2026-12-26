import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cityFreeIntro, freeSectionTitle, fallbackTourTitle, enlaceFreeTours } from "./pieza-libre-copy";
import { es } from "@/lib/translations/es";
import { en } from "@/lib/translations/en";

// Decisión del PO (6-11): la categoría se llama «Pieza libre» en todo lo que la nombra; solo el precio verde «Free tour» se queda.
describe("REQ-271 «Pieza libre» en la ciudad, los pines del mapa y los asuntos de los correos", () => {
  it("REQ-271 título de la sección de la ciudad: «Pieza libre (La Primera Pieza)»", () => {
    expect(freeSectionTitle()).toBe("Pieza libre (La Primera Pieza)");
  });
  it("REQ-271 intro de la ciudad sin «free tours»", () => {
    expect(cityFreeIntro("Barcelona", 67, 35)).toBe("35 tours y 67 en Pieza libre con guías locales en Barcelona.");
    // REQ-12200 y REQ-416: con costo primero; sin «guías locales» si alguna experiencia no tiene guía en persona.
    expect(cityFreeIntro("Roma", 3, 2, false)).toBe("2 tours y experiencias, y 3 en Pieza libre en Roma.");
    expect(cityFreeIntro("Lima", 1, 1)).toBe("1 tour y 1 en Pieza libre con guías locales en Lima.");
  });
  it("REQ-271 asunto de los correos cuando no hay título del tour: «Pieza libre 6782» (en: «Free Puzzle 6782», REQ-1103)", () => {
    expect(fallbackTourTitle(6782, "es")).toBe("Pieza libre 6782");
    expect(fallbackTourTitle(6782, "en")).toBe("Free Puzzle 6782");
    expect(fallbackTourTitle(null, "es")).toBe("Pieza libre");
  });
  it("REQ-271 pines del mapa: clave propia «Pieza libre» (en: «Free Puzzle», REQ-1103); el precio verde sigue con tours.free «Free tour»", () => {
    expect((es as Record<string, string>)["tours.freePin"]).toBe("Pieza libre");
    expect((en as Record<string, string>)["tours.freePin"]).toBe("Free Puzzle");
    expect((es as Record<string, string>)["tours.free"]).toBe("Free tour");
    const map = readFileSync("src/components/tours/ToursMap.tsx", "utf8");
    expect(map).toMatch(/el\.textContent = labelOf\(p, pin\)/); // REQ-3527: labelOf = «Cotizar» sin precio; si no, priceText
    expect(map).toMatch(/priceText\(p\.price, p\.currency, zero\)/);
  });
  it("REQ-271 la página de la ciudad y los correos usan estas funciones", () => {
    const city = readFileSync("src/app/destinos/[pais]/[ciudad]/page.tsx", "utf8");
    expect(city).toContain("freeSectionTitle()");
    expect(city).toContain("cityFreeIntro(");
    expect(readFileSync("src/booking/notify.ts", "utf8")).not.toMatch(/`Free tour \$\{/);
  });
});

describe("REQ-271 filtro «Tipo de actividad» de /tours (PO 6-11)", () => {
  it("REQ-271 el grupo viejo dice «Visitas guiadas y Pieza libre» (en: «Guided tours & Free Puzzle», REQ-1103)", async () => {
    const { groupLabel } = await import("@/tours/lib/extra-filters");
    expect(groupLabel("visitas", "es")).toBe("Visitas guiadas y Pieza libre");
    expect(groupLabel("visitas", "en")).toBe("Guided tours & Free Puzzle");
  });
});

describe("REQ-11956 y REQ-11958: enlaces de la ficha y de los free tours", () => {
  it("REQ-11958: enlace a cómo funciona un free tour, solo en español y sin «gratis»", () => {
    expect(enlaceFreeTours("es")).toEqual({ href: "/la-primera-pieza", label: "Cómo funciona un free tour" });
    expect(enlaceFreeTours("en")).toBeNull();
    expect(readFileSync("src/app/destinos/[pais]/[ciudad]/page.tsx", "utf8")).toContain("enlaceFreeTours(lang)");
  });

  it("REQ-11956: la ficha enlaza la guía pilar y el artículo de su ciudad; el hub de free tours, solo si lo es", () => {
    const src = readFileSync("src/app/destinos/[pais]/[ciudad]/[slug]/page.tsx", "utf8");
    expect(src).toContain("[...blog.guides, blog.propio, tour.isFreeTour ? enlaceFreeTours(lang) : null]");
    expect(src).toContain("guias={guias}");
  });
});
