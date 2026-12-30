import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";

// Ola 1 de la revisión de diseño (17 y 18 dic 2026, frente #1360; informe impecable-2026-12-18 I-06…I-10).
const read = (f: string) => readFileSync(f, "utf8");
const TOKEN = (name: string) => read("src/styles/design-system/colors.css").match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`))?.[1] ?? "";

const BOTONES = [
  "src/app/arma-tu-viaje/page.tsx",
  "src/app/traslados/page.tsx",
  "src/app/tour-retirado/page.tsx",
  "src/app/destinos/[pais]/[ciudad]/page.tsx",
  "src/components/companions/ComplementsHub.tsx",
  "src/components/companions/CompanionCarousel.tsx",
];

describe("REQ-11596: botones de texto blanco con contraste AA", () => {
  it("REQ-11596: ningún botón sólido usa bg-sky-500 (2.7:1 con blanco); usan el token bg-tp-cta o el rojo de marca (REQ-11815, UX-02)", () => {
    for (const f of BOTONES) {
      const src = read(f);
      expect(src, f).not.toMatch(/\bbg-sky-500\b(?!\/)/);
      expect(src, f).toMatch(/bg-(tp-cta\b|\[#C12909\])/);
    }
  });
  it("REQ-11596: blanco sobre el token y sobre su hover pasa 4.5:1", () => {
    expect(contrastRatio("#FFFFFF", "#00A6F4")).toBeLessThan(4.5); // el de antes
    expect(contrastRatio("#FFFFFF", TOKEN("tp-cta-blue"))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#FFFFFF", TOKEN("tp-cta-blue-hover"))).toBeGreaterThanOrEqual(4.5);
    for (const rojo of ["#C12909", "#A32207"]) expect(contrastRatio("#FFFFFF", rojo), rojo).toBeGreaterThanOrEqual(4.5); // REQ-11815
  });
});

describe("REQ-11597: el select de Ciudad tiene su etiqueta", () => {
  it("REQ-11597: label con htmlFor y select con el mismo id", () => {
    const src = read("src/components/tours/TourFiltersPanel.tsx");
    expect(src).toMatch(/<label[^>]*htmlFor=\{cityId\}/);
    expect(src).toMatch(/<select[\s\S]{0,40}id=\{cityId\}/);
  });
});

describe("REQ-11598: «Limpiar filtros» legible y en mayúscula de oración", () => {
  it("REQ-11598: texto en tipo oración en los 6 idiomas", () => {
    const esperado: Record<string, string> = { es: "Limpiar filtros", en: "Clear filters", pt: "Limpar filtros", fr: "Effacer les filtres", it: "Cancella filtri", de: "Filter löschen" };
    for (const [lang, txt] of Object.entries(esperado)) {
      expect(read(`src/lib/translations/${lang}.ts`), lang).toContain(`'tours.filters.clearFilters': '${txt}'`);
    }
  });
  it("REQ-11598: el botón va en blanco sobre el panel oscuro (≥ 4.5:1), no en azul 3.2:1", () => {
    const src = read("src/components/tours/TourFiltersPanel.tsx");
    const boton = src.slice(src.indexOf("{/* Clear Filters */}"), src.indexOf("t('tours.filters.clearFilters')"));
    expect(boton).toMatch(/text-white/);
    expect(contrastRatio("#2563EB", "#121D45")).toBeLessThan(4.5);
    expect(contrastRatio("#FFFFFF", "#121D45")).toBeGreaterThanOrEqual(4.5);
  });
});

describe("REQ-11599: precios del calendario de la ficha a 11 px o más", () => {
  it("REQ-11599: sin text-[8px], [9px] ni [10px] en el calendario", () => {
    const src = read("src/components/tours/one/ProviderDateCalendar.tsx");
    expect(src).not.toMatch(/text-\[(8|9|10)px\]/);
    expect(src).toMatch(/data-precio-proveedor className=\{`[^`]*text-\[11px\]/); // REQ-11458 sigue: moneda del proveedor visible
  });
});

describe("REQ-11600: nombre del país en las tarjetas de /destinos a 11 px o más", () => {
  it("REQ-11600: TopDestinations sin text-[10px]", () => {
    expect(read("src/components/destinations/hub/TopDestinations.tsx")).not.toMatch(/text-\[(8|9|10)px\]/);
  });
});

describe("REQ-11601: encabezados sin saltos (h1 → h2 → h3)", () => {
  it("REQ-11601: CardTitle acepta `as` y conserva h3 por omisión", () => {
    const src = read("src/components/ui/Card.tsx");
    expect(src).toMatch(/as: Tag = 'h3'/);
  });
  it("REQ-11601: /tours pone «Filtros» como h2 y un h2 de resultados antes de las tarjetas", () => {
    expect(read("src/components/tours/TourFiltersPanel.tsx")).toMatch(/<CardTitle as="h2">/);
    expect(read("src/components/tours/ToursPageClient.tsx")).toMatch(/<h2 className="sr-only">\{t\('tours\.resultsHeading'/);
    for (const lang of ["es", "en", "pt", "fr", "it", "de"]) expect(read(`src/lib/translations/${lang}.ts`), lang).toContain("'tours.resultsHeading':");
  });
  it("REQ-12274: en /tours el h2 va antes de los viajes propios, que son las primeras tarjetas", () => {
    const src = read("src/components/tours/ToursPageClient.tsx");
    const h2 = src.indexOf("<h2 className=\"sr-only\">{t('tours.resultsHeading'");
    expect(h2).toBeGreaterThan(-1);
    expect(h2).toBeLessThan(src.indexOf("<OwnTripsInTours "));
  });
  it("REQ-11601: /arma-tu-viaje pone un h2 antes del carrusel de sugerencias", () => {
    expect(read("src/app/arma-tu-viaje/page.tsx")).toMatch(/<h2 className="sr-only">\{t\.startRail\}<\/h2>/);
  });
});
