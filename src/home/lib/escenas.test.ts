import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import type { CountryNode } from "@/destinations/lib/catalog";
import { ESCENAS, escenaEn, escenaHrefs } from "./escenas";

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
    expect(s).toMatch(/<HeroVideo onScene=\{setEscena\}/);
    expect(s).toMatch(/href=\{sceneHrefs\[escena\]\}/);
    expect(readFileSync("src/components/home/v2/HeroVideo.tsx", "utf8")).toMatch(/addEventListener\('timeupdate'/);
    expect(readFileSync("src/app/page.tsx", "utf8")).toMatch(/sceneHrefs=\{escenaHrefs\(tree, lang\)\}/);
  });
});
