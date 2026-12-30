import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import type { CountryNode } from "@/destinations/lib/catalog";
import { ESCENAS, VER, escenaEn, escenaHrefs } from "./escenas";

const tree = [{ cities: [{ slug: "estambul", name: "Estambul", href: "/destinos/tr/estambul" }, { slug: "el-calafate", name: "El Calafate", href: "/destinos/ar/el-calafate" }] }] as unknown as CountryNode[];

describe("REQ-11806: el botón de la portada dice el lugar del video y lleva a él", () => {
  it("REQ-11806: las 12 escenas del montaje, cada una con nombre en los 6 idiomas", () => {
    expect(ESCENAS).toHaveLength(12);
    for (const e of ESCENAS) for (const l of ["es", "en", "pt", "de", "fr", "it"]) expect(e.lugar[l] && e.ciudad[l]).toBeTruthy();
    expect(ESCENAS.map((e) => e.ciudad.es)).toEqual(["Singapur", "Tokio", "El Cairo", "Dubái", "Estambul", "Cusco", "Cancún", "El Calafate", "Roma", "Pekín", "Puerto Iguazú", "París"]);
  });
  it("REQ-11806: cambia cada 3 s, a media transición, y no se pasa de la última", () => {
    expect([0, 3.2, 3.3, 12.5, 33.5, 36.5].map(escenaEn)).toEqual([0, 0, 1, 4, 11, 11]);
  });
  it("REQ-11806: enlaza la página de la ciudad y, si no está en el árbol, su búsqueda", () => {
    const hrefs = escenaHrefs(tree, "es");
    expect(hrefs[4]).toBe("/destinos/tr/estambul");
    expect(hrefs[7]).toBe("/destinos/ar/el-calafate");
    expect(hrefs[1]).toBe("/tours?search=Tokio");
    expect(escenaHrefs(null, "en")[9]).toBe("/tours?search=Beijing");
  });
  it("REQ-11806: la portada muestra el botón de la escena en lugar de la fila fija de ciudades (oculta)", () => {
    const s = readFileSync("src/components/home/v2/HeroSearch.tsx", "utf8");
    expect(s).toMatch(/const SHOW_QUICK_CITIES = false;/);
    expect(s).toMatch(/<HeroVideo onScene=\{onScene\}/);
    expect(s).toMatch(/href=\{sceneHrefs\[escena\]\}/);
    expect(readFileSync("src/components/home/v2/HeroVideo.tsx", "utf8")).toMatch(/addEventListener\('timeupdate'/);
    expect(readFileSync("src/app/page.tsx", "utf8")).toMatch(/sceneHrefs=\{escenaHrefs\(tree, lang\)\}/);
  });
});

// Revisión con docs/guia-ux-ui-referentes.md antes de publicar (regla del PO).
describe("REQ-11806: portada revisada con la guía de UX/UI", () => {
  const search = () => readFileSync("src/components/home/v2/HeroSearch.tsx", "utf8");
  const video = () => readFileSync("src/components/home/v2/HeroVideo.tsx", "utf8");
  it("REQ-11806: UX-01 48 px y UX-05 cambia al tocar", () => {
    expect(search()).toMatch(/min-h-12[^"]*active:scale-95/);
  });
  it("REQ-11806: UX-04 el texto dice qué pasa al tocar, en los 6 idiomas", () => {
    expect(Object.keys(VER).sort()).toEqual(["de", "en", "es", "fr", "it", "pt"]);
    expect(search()).toMatch(/\{VER\[language\] \?\? VER\.en\} \{ESCENAS\[escena\]\.lugar/);
  });
  it("REQ-11806: UX-70 bordes a 3:1 y velo suficiente para el titular sobre cuadros claros", () => {
    expect(search() + video()).not.toMatch(/border-white\/(25|30) [^"]*bg-\[#0A1330\]\/60/);
    const [, ...a] = video().match(/rgba\(10,19,48,([\d.]+)\)_0%,rgba\(10,19,48,([\d.]+)\)_45%/)!;
    for (const x of a) expect(Number(x)).toBeGreaterThanOrEqual(0.55);
  });
  it("REQ-11806: con el puntero o el foco encima, el botón no cambia de destino", () => {
    expect(search()).toMatch(/if \(!hold\.current\) setEscena\(i\)/);
    expect(search()).toMatch(/onFocus=.*onBlur=/);
  });
});

describe("REQ-11824: la guía de UX/UI se revisa antes de publicar", () => {
  it("REQ-11824: la regla está escrita en la guía", () => {
    expect(readFileSync("docs/guia-ux-ui-referentes.md", "utf8")).toMatch(/Antes de publicar cualquier cambio visible .*REQ-11824/);
  });
});

describe("REQ-11824: la regla llega a quien publica", () => {
  it("REQ-11824: CLAUDE.md manda revisar la guía antes de publicar algo visible", () => {
    expect(readFileSync("CLAUDE.md", "utf8")).toMatch(/docs\/guia-ux-ui-referentes\.md[\s\S]*?Antes de publicar algo visible/);
  });
});
