import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { destinoSinTours, type CityNode, type CountryNode } from "./catalog";

const node = (slug: string, es: string) => ({ slug, name: es, href: `/destinos/co/${slug}`, names: { es } }) as unknown as CityNode;
const tree = [{ iso2: "CO", slug: "co", name: "Colombia", href: "/destinos/co", cities: [node("bogota", "Bogotá"), node("cartagena-co", "Cartagena (CO)")] }] as unknown as CountryNode[];
// Filas reales de City en producción (24-12-2026).
const cities = [
  { slug: "cartagena", translations: { es: "Cartagena", fr: "Cartagena" } },
  { slug: "cartagena-co", translations: { es: "Cartagena (CO)", fr: "Carthagène (CO)" } },
  { slug: "san-andres", translations: { es: "San Andrés" } },
];

describe("REQ-12335: ciudad que existe pero se quedó sin viajes publicados", () => {
  it("REQ-12335: va a su gemela con tours", () => expect(destinoSinTours(tree, "co", "cartagena", cities)).toBe("/destinos/co/cartagena-co"));
  it("REQ-12335: sin gemela va al país", () => expect(destinoSinTours(tree, "co", "san-andres", cities)).toBe("/destinos/co"));
  it("REQ-12335: una ciudad o un país que no existen siguen en 404", () => {
    expect(destinoSinTours(tree, "co", "no-existe", cities)).toBeNull();
    expect(destinoSinTours(tree, "zz", "cartagena", cities)).toBeNull();
  });
  it("REQ-12335: la página de ciudad y sus metadatos usan la redirección", () => {
    expect(readFileSync("src/app/destinos/[pais]/[ciudad]/page.tsx", "utf8").match(/await cityOrRedirect\(/g)).toHaveLength(2);
  });
});
