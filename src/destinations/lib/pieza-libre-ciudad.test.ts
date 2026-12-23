import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { cityFreeExplainer } from "./pieza-libre-copy";

describe("REQ-11063: sección «Pieza libre en {ciudad}» con texto propio", () => {
  const x = cityFreeExplainer("Lisboa")!;
  const text = [x.title, ...x.body].join(" ");
  it("REQ-11063: título con la ciudad y texto que nombra «free tour en {ciudad}»", () => {
    expect(x.title).toBe("Pieza libre en Lisboa");
    expect(text).toContain("free tour en Lisboa");
  });
  it("REQ-11063: sin montos, sin FREETOUR, sin la frase de la insignia ni palabras prohibidas", () => {
    expect(text).not.toMatch(/\d/);
    expect(text).not.toMatch(/freetour/i);
    expect(text).not.toContain("Tú decides cuánto vale");
    expect(text).not.toMatch(/\b(miles|reales|mejores)\b/i);
  });
  it("REQ-11063: la página de la ciudad pinta la sección y deja las tarjetas de free tours en data-nosnippet", () => {
    const page = readFileSync("src/app/destinos/[pais]/[ciudad]/page.tsx", "utf8");
    expect(page).toContain("cityFreeExplainer(city.name, lang)");
    expect(page).toMatch(/<div data-nosnippet="">\s*<TourGrid tours=\{city\.freeTours\}/);
  });
  it("REQ-11063: en inglés, texto propio con «free tour in {ciudad}»; los idiomas que no se indexan, sin sección", () => {
    const en = cityFreeExplainer("Lisbon", "en")!;
    const t = [en.title, ...en.body].join(" ");
    expect(en.title).toBe("How a free tour works in Lisbon");
    expect(t).toContain("free tour in Lisbon");
    expect(t).not.toMatch(/\d|freetour|best|guarantee|un asesor/i);
    for (const l of ["pt", "fr", "de", "it"]) expect(cityFreeExplainer("Lisboa", l)).toBeNull();
  });
});
