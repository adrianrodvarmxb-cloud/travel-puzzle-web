import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { SLOGAN } from "./slogan";
import { homeCopy } from "./copy";

const nav = () => readFileSync("src/components/layout/Navbar.tsx", "utf8");
const hero = () => readFileSync("src/components/home/v2/HeroSearch.tsx", "utf8");

describe("REQ-12534: la marca sale una sola vez en la portada", () => {
  it("REQ-12534: el encabezado lleva el globo sin texto dentro, el nombre y el eslogan, también en celular", () => {
    expect(nav()).toMatch(/src="\/brand\/icono-tp-320\.webp" alt=""/);
    expect(nav()).not.toMatch(/<Logo /);
    expect(nav()).toMatch(/<PlatformTextLogo[^>]*layout="brand"[^>]*\/>/);
    expect(nav()).not.toMatch(/<PlatformTextLogo[^>]*hidden sm:block/);
    expect(nav()).toMatch(/font-slogan[^"]*">\{SLOGAN\[language\]/);
  });
  it("REQ-12534: la portada ya no repite logotipo ni eslogan (ocultos, reversible)", () => {
    expect(hero()).toMatch(/const SHOW_HERO_BRAND = false;/);
    expect(hero()).toMatch(/\{SHOW_HERO_BRAND && \(/);
    expect(hero()).toMatch(/\{SHOW_HERO_BRAND && <p className="font-slogan/);
  });
  it("REQ-12534: un solo eslogan por idioma para encabezado e inicio", () => {
    for (const l of ["es", "en", "pt", "fr", "de", "it"] as const) expect(homeCopy(l).heroSlogan).toBe(SLOGAN[l]);
  });
});
