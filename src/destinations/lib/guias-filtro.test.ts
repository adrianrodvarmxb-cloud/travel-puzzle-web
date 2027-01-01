import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { filtrarGuias } from "./guias-filtro";
import { GuiasList } from "@/components/destinations/GuiasList";

const city = (ciudad: string, nombre: string) => ({ ciudad, nombre, titulo: `Guía de ${nombre}`, href: `/destinos/x/${ciudad}#guia` });
const index = [
  { pais: "mx", name: "México", count: 2, cities: [city("cancun", "Cancún"), city("merida", "Mérida")] },
  { pais: "fr", name: "Francia", count: 1, cities: [city("paris", "París")] },
];

describe("REQ-11942: /guias con buscador y países plegados", () => {
  it("REQ-11942: busca ciudad o país sin acentos; país completo si coincide su nombre", () => {
    expect(filtrarGuias(index, "")).toEqual(index);
    expect(filtrarGuias(index, "cancun").map((c) => c.cities.map((x) => x.ciudad))).toEqual([["cancun"]]);
    expect(filtrarGuias(index, "MEXICO")[0].cities).toHaveLength(2);
    expect(filtrarGuias(index, "zzz")).toEqual([]);
  });
  it("REQ-11942: cada país llega plegado, con su ancla y sus enlaces en el HTML", () => {
    const out = renderToStaticMarkup(createElement(GuiasList, { index, counts: { mx: "2 guías", fr: "1 guía" }, label: "Busca una ciudad o país", none: "Sin resultados" }));
    expect(out).toContain('<details id="mx"');
    expect(out).not.toMatch(/<details[^>]* open/);
    expect(out).toContain('href="/destinos/x/paris#guia"');
    expect(out).toContain('type="search"');
    expect(readFileSync("src/app/guias/page.tsx", "utf8")).toContain("<GuiasList");
  });
});
