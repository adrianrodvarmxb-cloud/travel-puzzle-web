import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const hero = () => readFileSync("src/components/home/v2/HeroSearch.tsx", "utf8");

// Folio PENDIENTE (congelamiento de folios hasta el 20-12-2026; se folia el 21-12).
// PO, 17-12-2026: «centra las imágenes para que se vean más espectaculares, sobre todo en la vista móvil».
describe("carrusel principal en celular", () => {
  it("REQ-11681: la foto ocupa la franja de arriba (55 %) en celular y toda la portada desde md", () => {
    const s = hero();
    expect(s).toMatch(/absolute inset-x-0 top-0 h-\[55%\][^`]*md:inset-0 md:h-full/);
  });
  it("REQ-11681: cada tamaño tiene su degradado: franja que se funde en azul en celular, el de siempre desde md", () => {
    const s = hero();
    expect(s).toMatch(/#0A1330_55%,#0A1330_100%\)\] md:hidden/);
    expect(s).toMatch(/hidden bg-\[linear-gradient\(180deg,rgba\(10,19,48,0\.25\)_0%,rgba\(10,19,48,0\.6\)_55%,#0A1330_100%\)\] md:block/);
  });
  it("REQ-11681: el encuadre usa la variable de celular y la de escritorio desde md", () => {
    const s = hero();
    expect(s).toMatch(/\[object-position:var\(--hero-focus-m\)\]/);
    expect(s).toMatch(/md:\[object-position:var\(--hero-focus\)\]/);
  });
  it("REQ-11681: la foto de celular, si la ciudad tiene una, se pide con <source> hasta 767 px; en escritorio queda la horizontal", () => {
    const s = hero();
    expect(s).toMatch(/<picture key=\{s\.image\}>/);
    expect(s).toMatch(/s\.imageMobile && <source media="\(max-width: 767px\)" srcSet=\{transformedSrcSet\(s\.imageMobile, \[480, 828, 1200\]\)\}/);
  });
});
