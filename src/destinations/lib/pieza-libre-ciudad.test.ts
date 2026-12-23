import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { cityFreeExplainer } from "./pieza-libre-copy";

describe("REQ-11063: sección «Pieza libre en {ciudad}» con texto propio", () => {
  const x = cityFreeExplainer("Lisboa");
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
  it("REQ-11063: en inglés, portugués, francés, alemán e italiano, con la ciudad, sin montos ni FREETOUR", () => {
    for (const l of ["en", "pt", "fr", "de", "it"] as const) {
      const y = cityFreeExplainer("Lisboa", l);
      const all = [y.title, ...y.body].join(" ");
      expect(y.title).toContain("Lisboa");
      expect(y.body).toHaveLength(3);
      expect(all.toLowerCase()).toContain("free tour");
      expect(all).not.toMatch(/\d|freetour/i);
      expect(y.body[0]).not.toBe(x.body[0]);
    }
  });
  it("REQ-11063: la página de la ciudad pinta la sección y deja las tarjetas de free tours en data-nosnippet", () => {
    const page = readFileSync("src/app/destinos/[pais]/[ciudad]/page.tsx", "utf8");
    expect(page).toContain("cityFreeExplainer(city.name, lang)");
    expect(page).toMatch(/<div data-nosnippet="">\s*<TourGrid tours=\{city\.freeTours\}/);
  });
});
