import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { homeCopy } from "@/home/lib/copy";
import { partirTitular } from "@/home/lib/titular";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const LANGS = ["es", "en", "pt", "fr", "de", "it"] as const;

describe("REQ-11604: marca + look tech, ola 2 (hero y eslogan)", () => {
  it("REQ-11604: el titular se parte en la primera coma en los 6 idiomas (parte ligera + parte fuerte)", () => {
    for (const l of LANGS) {
      const { ligera, fuerte } = partirTitular(homeCopy(l).heroHeadline);
      expect(ligera.trim().length, l).toBeGreaterThan(0);
      expect(fuerte.trim().length, l).toBeGreaterThan(0);
      expect(ligera + fuerte, l).toBe(homeCopy(l).heroHeadline);
    }
    expect(partirTitular("Sin coma")).toEqual({ ligera: "", fuerte: "Sin coma" });
  });
  it("REQ-11604: el hero pinta el titular en dos pesos y el eslogan en Caveat, sin etiqueta «En pantalla» ni flechas", () => {
    const hero = read("src/components/home/v2/HeroSearch.tsx");
    expect(hero).toMatch(/partirTitular\(/);
    expect(hero).toMatch(/font-extralight[^"]*">\{titular\.ligera\}/);
    expect(hero).toMatch(/font-semibold[^"]*">\{titular\.fuerte\}/);
    expect(hero).toMatch(/font-slogan[^"]*"[^>]*>\{c\.heroSlogan\}/);
    expect(hero).toMatch(/<h1 className="[^"]*\[text-shadow:[^"]*"/); // la parte ligera se lee sobre la foto
    expect(hero).not.toMatch(/\{c\.onScreen\(/);
    expect(hero).not.toMatch(/searchCta\} →/);
  });
  it("REQ-11604: el eslogan existe en los 6 idiomas y los enlaces del hero no llevan flecha", () => {
    expect(homeCopy("es").heroSlogan).toBe("Armamos tu viaje");
    for (const l of LANGS) {
      expect(homeCopy(l).heroSlogan, l).toBeTruthy();
      expect(homeCopy(l).seeToursIn("X"), l).not.toMatch(/→/);
    }
  });
  it("REQ-11604: la franja de confianza deja la bajada en tipo normal (sin mono en mayúsculas espaciadas)", () => {
    const strip = read("src/components/home/v2/ProofStrip.tsx");
    expect(strip).toMatch(/\{p\.sub\}/);
    const sub = strip.match(/<p className="([^"]*)">\{p\.sub\}/)?.[1] ?? "";
    expect(sub).not.toMatch(/uppercase|font-data|tracking-/);
  });
  it("REQ-11604: Caveat se carga local (OFL), solo peso 600 y sin precarga", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).toMatch(/variable: "--font-caveat"/);
    expect(layout).toMatch(/caveat-latin-600-normal\.woff2/);
    expect(layout).toMatch(/\$\{caveat\.variable\}/);
    expect(read("src/app/fonts/caveat/OFL.txt")).toMatch(/Open Font License/);
    expect(read("src/app/globals.css")).toMatch(/\.font-slogan \{[^}]*var\(--font-caveat\)/);
  });
});
