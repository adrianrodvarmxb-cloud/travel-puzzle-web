import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const hero = () => readFileSync("src/components/home/v2/HeroSearch.tsx", "utf8");

// Folio PENDIENTE (congelamiento de folios hasta el 20-12-2026; se folia el 21-12).
// PO, 17-12-2026: «centra las imágenes para que se vean más espectaculares, sobre todo en la vista móvil».
describe("carrusel principal en celular", () => {
  it("la foto ocupa la franja de arriba (55 %) en celular y toda la portada desde md", () => {
    const s = hero();
    expect(s).toMatch(/absolute inset-x-0 top-0 h-\[55%\][^`]*md:inset-0 md:h-full/);
  });
  it("cada tamaño tiene su degradado: franja que se funde en azul en celular, el de siempre desde md", () => {
    const s = hero();
    expect(s).toMatch(/#0A1330_55%,#0A1330_100%\)\] md:hidden/);
    expect(s).toMatch(/hidden bg-\[linear-gradient\(180deg,rgba\(10,19,48,0\.25\)_0%,rgba\(10,19,48,0\.6\)_55%,#0A1330_100%\)\] md:block/);
  });
  it("el encuadre usa la variable de celular y la de escritorio desde md", () => {
    const s = hero();
    expect(s).toMatch(/\[object-position:var\(--hero-focus-m\)\]/);
    expect(s).toMatch(/md:\[object-position:var\(--hero-focus\)\]/);
  });
});
